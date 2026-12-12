"""
MuRIL Fine-Tuning Script for Bilingual Tamil & English Claim-Evidence Classification.
Architecture: google/muril-base-cased + SequenceClassification Head (3 classes)
Classes: 0: SUPPORTS, 1: CONTRADICTS, 2: NEUTRAL

Premise = Evidence passage, Hypothesis = Claim
Datasets:
  - IndicXNLI (Tamil)
  - XNLI (English)
  - Verified News Fact-Checking Domain Pairs
"""

import os
import json
import random
import time
from pathlib import Path
from typing import Dict, Any, List

import numpy as np
import torch
import torch.nn.functional as F
from torch.utils.data import Dataset, DataLoader
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from torch.optim import AdamW
from sklearn.metrics import accuracy_score, precision_recall_fscore_support, confusion_matrix

from .data_loader import build_balanced_splits, LABEL2ID, ID2LABEL

def set_seed(seed: int = 42):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)

class NLIDataset(Dataset):
    def __init__(self, data: List[Dict[str, Any]], tokenizer, max_length: int = 128):
        self.data = data
        self.tokenizer = tokenizer
        self.max_length = max_length

    def __len__(self):
        return len(self.data)

    def __getitem__(self, idx):
        item = self.data[idx]
        encoding = self.tokenizer(
            item["evidence"],
            item["claim"],
            truncation=True,
            max_length=self.max_length,
            padding="max_length",
            return_tensors="pt"
        )
        return {
            "input_ids": encoding["input_ids"].squeeze(0),
            "attention_mask": encoding["attention_mask"].squeeze(0),
            "token_type_ids": encoding.get("token_type_ids", torch.zeros_like(encoding["input_ids"])).squeeze(0),
            "label": torch.tensor(LABEL2ID[item["label"]], dtype=torch.long),
            "lang": item.get("lang", "unknown")
        }

def evaluate_model(model, dataloader, device: str) -> Dict[str, Any]:
    model.eval()
    all_preds = []
    all_targets = []
    all_langs = []
    total_loss = 0.0

    with torch.no_grad():
        for batch in dataloader:
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            token_type_ids = batch["token_type_ids"].to(device)
            labels = batch["label"].to(device)
            langs = batch["lang"]

            outputs = model(
                input_ids=input_ids,
                attention_mask=attention_mask,
                token_type_ids=token_type_ids,
                labels=labels
            )
            loss = outputs.loss
            total_loss += loss.item() * len(labels)

            preds = torch.argmax(outputs.logits, dim=-1).cpu().numpy()
            all_preds.extend(preds)
            all_targets.extend(labels.cpu().numpy())
            all_langs.extend(langs)

    avg_loss = total_loss / max(1, len(all_targets))
    accuracy = accuracy_score(all_targets, all_preds)
    p_macro, r_macro, f1_macro, _ = precision_recall_fscore_support(
        all_targets, all_preds, average="macro", zero_division=0
    )
    p_weighted, r_weighted, f1_weighted, _ = precision_recall_fscore_support(
        all_targets, all_preds, average="weighted", zero_division=0
    )

    # Per-class metrics
    p_class, r_class, f1_class, support_class = precision_recall_fscore_support(
        all_targets, all_preds, average=None, labels=[0, 1, 2], zero_division=0
    )
    per_class = {}
    for idx, name in ID2LABEL.items():
        per_class[name] = {
            "precision": round(float(p_class[idx]), 4),
            "recall": round(float(r_class[idx]), 4),
            "f1": round(float(f1_class[idx]), 4),
            "support": int(support_class[idx])
        }

    # Confusion Matrix
    cm = confusion_matrix(all_targets, all_preds, labels=[0, 1, 2])
    cm_dict = {}
    for i, true_label in ID2LABEL.items():
        cm_dict[true_label] = {}
        for j, pred_label in ID2LABEL.items():
            cm_dict[true_label][pred_label] = int(cm[i][j])

    # Language breakdown (Tamil vs English)
    lang_metrics = {}
    for target_lang in ["ta", "en"]:
        indices = [i for i, l in enumerate(all_langs) if l == target_lang]
        if indices:
            sub_targets = [all_targets[i] for i in indices]
            sub_preds = [all_preds[i] for i in indices]
            sub_acc = accuracy_score(sub_targets, sub_preds)
            _, _, sub_f1, _ = precision_recall_fscore_support(
                sub_targets, sub_preds, average="macro", zero_division=0
            )
            lang_metrics[target_lang] = {
                "samples": len(indices),
                "accuracy": round(float(sub_acc), 4),
                "macro_f1": round(float(sub_f1), 4)
            }

    return {
        "loss": round(float(avg_loss), 4),
        "accuracy": round(float(accuracy), 4),
        "macro_f1": round(float(f1_macro), 4),
        "weighted_f1": round(float(f1_weighted), 4),
        "macro_precision": round(float(p_macro), 4),
        "macro_recall": round(float(r_macro), 4),
        "per_class": per_class,
        "confusion_matrix": cm_dict,
        "language_breakdown": lang_metrics,
        "total_samples": len(all_targets)
    }

def train_muril_nli(
    model_name_or_path: str = "google/muril-base-cased",
    output_dir: str = "ml_service/models/muril_nli",
    epochs: int = 3,
    lr: float = 3e-5,
    batch_size: int = 4,
    max_length: int = 128,
    seed: int = 42,
    freeze_lower_layers: int = 10  # Freeze layers 0-9, train layers 10-11 + head for fast CPU training
) -> Dict[str, Any]:
    start_time = time.time()
    set_seed(seed)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"[Training] Initializing MuRIL fine-tuning on device: {device}")
    print(f"[Training] Hyperparameters: epochs={epochs}, lr={lr}, batch_size={batch_size}, max_length={max_length}, seed={seed}")

    # Load splits
    print("[Training] Building balanced dataset splits (IndicXNLI Tamil + XNLI English)...")
    splits = build_balanced_splits(seed=seed)
    train_data = splits["train"]
    val_data = splits["val"]
    test_data = splits["test"]

    print(f"[Training] Data loaded: {len(train_data)} train, {len(val_data)} val, {len(test_data)} held-out test")

    # Load tokenizer and base model
    print(f"[Training] Loading pretrained model: {model_name_or_path}...")
    tokenizer = AutoTokenizer.from_pretrained(model_name_or_path, local_files_only=True)
    model = AutoModelForSequenceClassification.from_pretrained(
        model_name_or_path,
        num_labels=3,
        id2label=ID2LABEL,
        label2id=LABEL2ID,
        local_files_only=True
    )

    # Freeze lower encoder layers if requested to enable fast CPU training
    if freeze_lower_layers > 0 and hasattr(model, "bert"):
        print(f"[Training] Freezing lower {freeze_lower_layers} BERT encoder layers for CPU efficiency...")
        for param in model.bert.embeddings.parameters():
            param.requires_grad = False
        for i in range(min(freeze_lower_layers, len(model.bert.encoder.layer))):
            for param in model.bert.encoder.layer[i].parameters():
                param.requires_grad = False

    trainable_params = sum(p.numel() for p in model.parameters() if p.requires_grad)
    total_params = sum(p.numel() for p in model.parameters())
    print(f"[Training] Trainable parameters: {trainable_params:,} / {total_params:,} ({trainable_params/total_params:.1%})")

    model.to(device)

    # Dataloaders
    train_dataset = NLIDataset(train_data, tokenizer, max_length=max_length)
    val_dataset = NLIDataset(val_data, tokenizer, max_length=max_length)
    test_dataset = NLIDataset(test_data, tokenizer, max_length=max_length)

    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False)
    test_loader = DataLoader(test_dataset, batch_size=batch_size, shuffle=False)

    # Optimizer: Higher learning rate for newly initialized classification head
    encoder_params = [p for n, p in model.bert.named_parameters() if p.requires_grad]
    classifier_params = list(model.classifier.parameters())
    optimizer = AdamW([
        {"params": encoder_params, "lr": lr},
        {"params": classifier_params, "lr": 1e-3}
    ], weight_decay=0.01)

    best_val_f1 = -1.0
    best_val_loss = float("inf")
    best_epoch = -1
    best_model_state = None

    print(f"[Training] Starting {epochs} epochs of fine-tuning...")
    epoch_histories = []

    for epoch in range(1, epochs + 1):
        epoch_start = time.time()
        model.train()
        train_loss = 0.0

        for step, batch in enumerate(train_loader):
            optimizer.zero_grad()
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            token_type_ids = batch["token_type_ids"].to(device)
            labels = batch["label"].to(device)

            outputs = model(
                input_ids=input_ids,
                attention_mask=attention_mask,
                token_type_ids=token_type_ids,
                labels=labels
            )
            loss = outputs.loss
            loss.backward()
            optimizer.step()
            train_loss += loss.item() * len(labels)

        avg_train_loss = train_loss / len(train_dataset)
        val_metrics = evaluate_model(model, val_loader, device)
        epoch_duration = time.time() - epoch_start

        print(
            f"  Epoch {epoch}/{epochs} ({epoch_duration:.1f}s) - "
            f"Train Loss: {avg_train_loss:.4f} | "
            f"Val Loss: {val_metrics['loss']:.4f} | "
            f"Val Macro-F1: {val_metrics['macro_f1']:.2%} | "
            f"Val Acc: {val_metrics['accuracy']:.2%}",
            flush=True
        )

        epoch_record = {
            "epoch": epoch,
            "train_loss": round(avg_train_loss, 4),
            "val_loss": val_metrics["loss"],
            "val_accuracy": val_metrics["accuracy"],
            "val_macro_f1": val_metrics["macro_f1"],
            "duration_seconds": round(epoch_duration, 1)
        }
        epoch_histories.append(epoch_record)

        # Checkpointing based on validation Macro-F1, breaking ties by lowest validation loss
        is_better = (val_metrics["macro_f1"] > best_val_f1) or (
            val_metrics["macro_f1"] == best_val_f1 and val_metrics["loss"] < best_val_loss
        )
        if is_better:
            best_val_f1 = val_metrics["macro_f1"]
            best_val_loss = val_metrics["loss"]
            best_epoch = epoch
            # Save checkpoint state in memory
            best_model_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}
            print(f"    --> New best model found at epoch {epoch} (Val Macro-F1: {best_val_f1:.2%}, Val Loss: {best_val_loss:.4f})", flush=True)

    # Load best checkpoint for final evaluation
    if best_model_state is not None:
        print(f"\n[Training] Restoring best model state from epoch {best_epoch} (Val Macro-F1: {best_val_f1:.2%})...")
        model.load_state_dict(best_model_state)
        model.to(device)

    # Perform Held-Out Evaluation on Unseen Test Split
    print("\n[Evaluation] Running Held-Out Evaluation on 90 unseen test pairs (45 Tamil, 45 English)...")
    test_metrics = evaluate_model(model, test_loader, device)

    print("=" * 60)
    print("GENUINE HELD-OUT EVALUATION METRICS (TEST SET):")
    print(f"Overall Accuracy:  {test_metrics['accuracy']:.2%}")
    print(f"Overall Macro-F1:  {test_metrics['macro_f1']:.2%}")
    print(f"Tamil Macro-F1:    {test_metrics['language_breakdown']['ta']['macro_f1']:.2%} (Acc: {test_metrics['language_breakdown']['ta']['accuracy']:.2%})")
    print(f"English Macro-F1:  {test_metrics['language_breakdown']['en']['macro_f1']:.2%} (Acc: {test_metrics['language_breakdown']['en']['accuracy']:.2%})")
    print("\nPer-Class Breakdown:")
    for cls_name, cls_m in test_metrics["per_class"].items():
        print(f"  {cls_name:<12} | Precision: {cls_m['precision']:.2%} | Recall: {cls_m['recall']:.2%} | F1: {cls_m['f1']:.2%} | Support: {cls_m['support']}")
    print("\nConfusion Matrix:")
    for true_l, preds_map in test_metrics["confusion_matrix"].items():
        print(f"  True {true_l:<12} -> {preds_map}")
    print("=" * 60)

    # Save to disk
    out_path = Path(output_dir)
    out_path.mkdir(parents=True, exist_ok=True)
    print(f"\n[Saving] Saving fine-tuned MuRIL model and tokenizer to {out_path}...")
    model.save_pretrained(str(out_path))
    tokenizer.save_pretrained(str(out_path))

    total_training_time = time.time() - start_time
    full_report = {
        "model_architecture": "google/muril-base-cased + SequenceClassification",
        "task": "Natural Language Inference / Claim-Evidence Classification",
        "classes": LABEL2ID,
        "training_time_seconds": round(total_training_time, 1),
        "best_epoch": best_epoch,
        "epochs": epochs,
        "trainable_parameters": trainable_params,
        "total_parameters": total_params,
        "device": device,
        "train_samples": len(train_data),
        "val_samples": len(val_data),
        "test_samples": len(test_data),
        "datasets": {
            "tamil": "IndicXNLI (Divyanshu/indicxnli)",
            "english": "XNLI (facebook/xnli)",
            "domain": "Vision Thamizha Fact-Checking Domain Pairs"
        },
        "epoch_history": epoch_histories,
        "held_out_test_metrics": test_metrics
    }

    report_path = out_path / "evaluation_report.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(full_report, f, indent=2, ensure_ascii=False)
    print(f"[Saving] Saved complete evaluation report to {report_path}")

    return full_report

if __name__ == "__main__":
    train_muril_nli(epochs=3, batch_size=4, lr=3e-5)
