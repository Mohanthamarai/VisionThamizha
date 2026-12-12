"""
Held-Out Benchmark Evaluation for MuRIL Claim-Evidence Classifier.
Calculates Accuracy, Precision, Recall, Macro-F1, Per-Class Metrics, and Confusion Matrix
on the held-out test split (IndicXNLI Tamil + XNLI English).
"""

import os
import json
import torch
from pathlib import Path
from torch.utils.data import DataLoader
from transformers import AutoTokenizer, AutoModelForSequenceClassification

from .data_loader import build_balanced_splits, ID2LABEL, LABEL2ID
from .train_muril import NLIDataset, evaluate_model

def evaluate_saved_checkpoint(
    checkpoint_dir: str = "ml_service/models/muril_nli",
    batch_size: int = 4,
    max_length: int = 128,
    seed: int = 42
):
    if not os.path.exists(checkpoint_dir):
        print(f"[Error] Checkpoint dir {checkpoint_dir} does not exist.")
        return None

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"[Evaluation] Loading checkpoint from {checkpoint_dir} on {device}...")
    tokenizer = AutoTokenizer.from_pretrained(checkpoint_dir)
    model = AutoModelForSequenceClassification.from_pretrained(checkpoint_dir).to(device)
    model.eval()

    splits = build_balanced_splits(seed=seed)
    test_data = splits["test"]
    print(f"[Evaluation] Loaded {len(test_data)} held-out test pairs...")

    test_dataset = NLIDataset(test_data, tokenizer, max_length=max_length)
    test_loader = DataLoader(test_dataset, batch_size=batch_size, shuffle=False)

    metrics = evaluate_model(model, test_loader, device)

    results = {
        "model_name": "google/muril-base-cased (Fine-Tuned)",
        "task": "Claim-Evidence Natural Language Inference (Bilingual Tamil & English)",
        "checkpoint_dir": checkpoint_dir,
        "device": device,
        "metrics": metrics
    }

    print("=" * 60)
    print("HELD-OUT CHECKPOINT EVALUATION RESULTS:")
    print(f"Overall Accuracy: {metrics['accuracy']:.2%}")
    print(f"Overall Macro-F1: {metrics['macro_f1']:.2%}")
    print(f"Tamil Macro-F1:   {metrics['language_breakdown']['ta']['macro_f1']:.2%} (Acc: {metrics['language_breakdown']['ta']['accuracy']:.2%})")
    print(f"English Macro-F1: {metrics['language_breakdown']['en']['macro_f1']:.2%} (Acc: {metrics['language_breakdown']['en']['accuracy']:.2%})")
    print("=" * 60)

    out_file = Path(checkpoint_dir) / "held_out_benchmark.json"
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print(f"[Evaluation] Saved results to {out_file}")

    return results

if __name__ == "__main__":
    evaluate_saved_checkpoint()
