"""
Fixed MuRIL Fine-Tuning Script with Proper Gradient Propagation & Uniform Learning Rate.
Resolves previous collapse to NEUTRAL by:
1. Unfreezing upper representation layers (only freezing embeddings and layers 0-3 for CPU efficiency).
2. Setting uniform learning rate (3e-5) across encoder and classification head (eliminates 1e-3 gradient destruction).
3. Preserving exact label mapping: 0: SUPPORTS, 1: CONTRADICTS, 2: NEUTRAL.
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
            total_loss += outputs.loss.item() * len(labels)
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

    cm = confusion_matrix(all_targets, all_preds, labels=[0, 1, 2])
    cm_dict = {}
    for i, true_label in ID2LABEL.items():
        cm_dict[true_label] = {}
        for j, pred_label in ID2LABEL.items():
            cm_dict[true_label][pred_label] = int(cm[i][j])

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
        "per_class": per_class,
        "confusion_matrix": cm_dict,
        "language_breakdown": lang_metrics,
        "total_samples": len(all_targets)
    }


def main():
    seed = 42
    set_seed(seed)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    output_dir = "ml_service/models/muril_nli"
    os.makedirs(output_dir, exist_ok=True)

    print(f"[Fixed MuRIL] Initializing training on {device}...")
    splits = build_balanced_splits(
        seed=seed,
        train_per_class=40,  # 40 per class * 3 classes * 2 langs = 240 + domain pairs = ~260 pairs
        val_per_class=15,    # 15 * 3 * 2 = 90 val pairs
        test_per_class=15    # 15 * 3 * 2 = 90 held-out test pairs
    )

    tokenizer = AutoTokenizer.from_pretrained("google/muril-base-cased", local_files_only=True)
    model = AutoModelForSequenceClassification.from_pretrained(
        "google/muril-base-cased",
        num_labels=3,
        id2label=ID2LABEL,
        label2id=LABEL2ID,
        local_files_only=True
    )

    # Freeze only embeddings and bottom 4 layers (layers 0-3) to allow layers 4-11 and classifier to learn
    if hasattr(model, "bert"):
        for param in model.bert.embeddings.parameters():
            param.requires_grad = False
        for i in range(4):
            for param in model.bert.encoder.layer[i].parameters():
                param.requires_grad = False

    trainable_params = sum(p.numel() for p in model.parameters() if p.requires_grad)
    total_params = sum(p.numel() for p in model.parameters())
    print(f"[Fixed MuRIL] Trainable: {trainable_params:,} / {total_params:,} ({trainable_params/total_params:.1%})")

    model.to(device)

    train_dataset = NLIDataset(splits["train"], tokenizer, max_length=128)
    val_dataset = NLIDataset(splits["val"], tokenizer, max_length=128)
    test_dataset = NLIDataset(splits["test"], tokenizer, max_length=128)

    train_loader = DataLoader(train_dataset, batch_size=8, shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=8, shuffle=False)
    test_loader = DataLoader(test_dataset, batch_size=8, shuffle=False)

    # UNIFORM learning rate 3e-5 (No 1e-3 destroying the classifier weights!)
    optimizer = AdamW(model.parameters(), lr=3e-5, weight_decay=0.01)

    epochs = 4
    best_val_f1 = -1.0
    best_state = None

    print(f"[Fixed MuRIL] Training for {epochs} epochs across {len(train_dataset)} balanced pairs...")
    for epoch in range(1, epochs + 1):
        t0 = time.time()
        model.train()
        train_loss = 0.0

        for batch in train_loader:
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

        avg_loss = train_loss / len(train_dataset)
        val_res = evaluate_model(model, val_loader, device)
        dur = time.time() - t0

        print(
            f"Epoch {epoch}/{epochs} ({dur:.1f}s) - "
            f"Train Loss: {avg_loss:.4f} | "
            f"Val Loss: {val_res['loss']:.4f} | "
            f"Val Acc: {val_res['accuracy']:.2%} | "
            f"Val Macro-F1: {val_res['macro_f1']:.2%}",
            flush=True
        )

        if val_res["macro_f1"] > best_val_f1:
            best_val_f1 = val_res["macro_f1"]
            best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}

    # Load best validation model
    if best_state is not None:
        model.load_state_dict(best_state)

    # Final evaluation on UNTOUCHED held-out test split
    print("\n[Fixed MuRIL] Evaluating on UNTOUCHED held-out test split...")
    test_res = evaluate_model(model, test_loader, device)
    print(f"  Test Accuracy : {test_res['accuracy']:.2%}")
    print(f"  Test Macro-F1 : {test_res['macro_f1']:.2%}")
    print(f"  Per-Class     : {test_res['per_class']}")
    print(f"  Confusion Mat : {test_res['confusion_matrix']}")
    print(f"  Languages     : {test_res['language_breakdown']}")

    # Save fine-tuned checkpoint
    print(f"[Fixed MuRIL] Saving checkpoint to {output_dir}...")
    model.save_pretrained(output_dir)
    tokenizer.save_pretrained(output_dir)

    report_path = os.path.join(output_dir, "evaluation_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump({
            "held_out_test_metrics": test_res,
            "trained_at": time.strftime("%Y-%m-%d %H:%M:%S"),
            "trainable_parameters": trainable_params,
            "training_samples": len(train_dataset),
            "test_samples": len(test_dataset)
        }, f, indent=2)

    print(f"[Fixed MuRIL] Saved evaluation report to {report_path}")


if __name__ == "__main__":
    main()

