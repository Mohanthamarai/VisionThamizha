import os
import json
import torch
import torch.nn.functional as F
from ..config import DEVICE, MURIL_MODEL_ID, MURIL_CHECKPOINT_PATH
from ..schemas import ClaimEvidenceResponse, ModelStatusEnum
from ..model_registry import registry

LABELS = ["SUPPORTS", "CONTRADICTS", "NEUTRAL"]


class MurilService:
    def __init__(self):
        self.device = DEVICE
        self.tokenizer = None
        self.model = None
        self.is_loaded = False
        self.is_fine_tuned = False
        self.macro_f1 = 0.0
        self._init_status()

    def _has_checkpoint_weights(self) -> bool:
        if not (os.path.exists(MURIL_CHECKPOINT_PATH) and os.path.isdir(MURIL_CHECKPOINT_PATH)):
            return False
        return (
            os.path.exists(os.path.join(MURIL_CHECKPOINT_PATH, "model.safetensors")) or
            os.path.exists(os.path.join(MURIL_CHECKPOINT_PATH, "pytorch_model.bin"))
        )

    def _read_evaluation_metric(self) -> float:
        report_file = os.path.join(MURIL_CHECKPOINT_PATH, "evaluation_report.json")
        if os.path.exists(report_file):
            try:
                with open(report_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    return float(data.get("held_out_test_metrics", {}).get("macro_f1", 0.0))
            except Exception:
                pass
        return 0.0

    def _init_status(self):
        if self._has_checkpoint_weights():
            self.macro_f1 = self._read_evaluation_metric()
            status = ModelStatusEnum.EXPERIMENTAL if self.macro_f1 < 0.50 else ModelStatusEnum.READY
            note = (
                f"MuRIL NLI checkpoint active (EXPERIMENTAL: held-out Macro-F1 {self.macro_f1:.2%}). "
                "Primary factual verdict determined by Google Grounding + verified sources."
            )
            registry.update_status("muril", status, note)
        else:
            registry.update_status(
                "muril",
                ModelStatusEnum.MODEL_NOT_READY,
                "MuRIL architecture registered. Fine-tuned sequence classification head requires local checkpoint (models/muril_nli)."
            )

    def _ensure_loaded(self):
        if self.is_loaded:
            return True

        try:
            from transformers import AutoTokenizer, AutoModelForSequenceClassification
            if self._has_checkpoint_weights():
                print(f"[MuRIL] Loading fine-tuned checkpoint from {MURIL_CHECKPOINT_PATH}...")
                self.tokenizer = AutoTokenizer.from_pretrained(MURIL_CHECKPOINT_PATH)
                self.model = AutoModelForSequenceClassification.from_pretrained(MURIL_CHECKPOINT_PATH)
                self.model.to(self.device)
                self.model.eval()
                self.is_loaded = True
                self.is_fine_tuned = True
                self.macro_f1 = self._read_evaluation_metric()
                status = ModelStatusEnum.EXPERIMENTAL if self.macro_f1 < 0.50 else ModelStatusEnum.READY
                note = (
                    f"Fine-tuned NLI checkpoint loaded on {self.device}. "
                    f"Status: {status.value} (Held-out Macro-F1: {self.macro_f1:.2%})."
                )
                registry.update_status("muril", status, note)
                return True

            print(f"[MuRIL] No local fine-tuned checkpoint found at {MURIL_CHECKPOINT_PATH}.")
            self.tokenizer = AutoTokenizer.from_pretrained(MURIL_MODEL_ID)
            self.is_loaded = True
            self.is_fine_tuned = False
            registry.update_status(
                "muril",
                ModelStatusEnum.MODEL_NOT_READY,
                "Base MuRIL tokenizer ready. Classification head requires fine-tuning checkpoint."
            )
            return True
        except Exception as e:
            print(f"[MuRIL] Error loading model: {e}")
            registry.update_status("muril", ModelStatusEnum.FAILED, str(e))
            return False

    def classify_claim_evidence(self, claim: str, evidence: str) -> ClaimEvidenceResponse:
        """
        Classifies claim-evidence pair as SUPPORTS, CONTRADICTS, or NEUTRAL.
        Premise: Evidence
        Hypothesis: Claim
        """
        self._ensure_loaded()

        if not self.is_fine_tuned or self.model is None or self.tokenizer is None:
            return ClaimEvidenceResponse(
                label="NEUTRAL",
                probabilities={"SUPPORTS": 0.0, "CONTRADICTS": 0.0, "NEUTRAL": 1.0},
                premise=evidence,
                hypothesis=claim,
                model_status=ModelStatusEnum.MODEL_NOT_READY.value,
                is_fine_tuned=False,
                confidence_score=0.0
            )

        # Real PyTorch inference with fine-tuned checkpoint
        inputs = self.tokenizer(
            evidence,
            claim,
            truncation=True,
            max_length=256,
            padding="max_length",
            return_tensors="pt"
        ).to(self.device)

        with torch.no_grad():
            outputs = self.model(**inputs)
            logits = outputs.logits
            probs = F.softmax(logits, dim=-1).squeeze().tolist()

        if isinstance(probs, float):
            probs = [probs]

        prob_dict = {
            LABELS[i]: round(probs[i], 4) for i in range(min(len(LABELS), len(probs)))
        }
        best_idx = int(torch.argmax(logits, dim=-1).item())
        pred_label = LABELS[best_idx] if best_idx < len(LABELS) else "NEUTRAL"
        confidence = prob_dict.get(pred_label, 0.0)

        status_str = ModelStatusEnum.EXPERIMENTAL.value if self.macro_f1 < 0.50 else ModelStatusEnum.READY.value

        # Warning checks for degenerate collapse, near-uniform entropy, or experimental boundaries
        max_p = max(prob_dict.values())
        min_p = min(prob_dict.values())
        warning_msg = None

        if (max_p - min_p) < 0.08:
            warning_msg = (
                "NEAR_UNIFORM_ENTROPY: Model prediction probabilities are near-uniform across classes. "
                "Cross-encoder signal is experimental and must not determine factual verdict."
            )
        elif self.macro_f1 < 0.50:
            warning_msg = (
                f"EXPERIMENTAL_MODEL: Cross-encoder evaluated below production threshold (Held-out Macro-F1: {self.macro_f1:.2%}). "
                "Factual verdict is anchored strictly in Google Search Grounding and institutional sources."
            )

        return ClaimEvidenceResponse(
            label=pred_label,
            probabilities=prob_dict,
            premise=evidence,
            hypothesis=claim,
            model_status=status_str,
            is_fine_tuned=True,
            confidence_score=confidence,
            warning=warning_msg
        )


muril_service = MurilService()
