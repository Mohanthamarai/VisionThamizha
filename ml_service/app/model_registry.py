from typing import Dict
from .schemas import ModelInfo, ModelStatusEnum
from .config import (
    DEVICE,
    MURIL_MODEL_ID,
    MURIL_CHECKPOINT_PATH,
    XCEPTION_WEIGHTS_PATH,
    AASIST_WEIGHTS_PATH,
    WHISPER_MODEL_SIZE,
    OCR_ENGINE_PREFERENCE
)
import os


class ModelRegistry:
    def __init__(self):
        self._models: Dict[str, ModelInfo] = {
            "muril": ModelInfo(
                name="MuRIL Claim-Evidence Cross-Encoder",
                architecture="google/muril-base-cased (BERT-based)",
                version="1.0",
                status=ModelStatusEnum.NOT_LOADED.value,
                device=DEVICE,
                weights_source=MURIL_CHECKPOINT_PATH if os.path.exists(MURIL_CHECKPOINT_PATH) else MURIL_MODEL_ID,
                is_deepfake_calibrated=False,
                supported_languages=["ta", "en"],
                notes="Bilingual English-Tamil NLI cross-encoder. Status marked EXPERIMENTAL if held-out Macro-F1 < 0.50."
            ),
            "ocr": ModelInfo(
                name="Bilingual Tamil-English OCR Engine",
                architecture="EasyOCR (CRAFT + CRNN / CTC)",
                version="1.7.2",
                status=ModelStatusEnum.NOT_LOADED.value,
                device=DEVICE,
                weights_source="Official EasyOCR Models (Tamil + English)",
                is_deepfake_calibrated=False,
                supported_languages=["ta", "en"],
                notes="Text detection and bilingual recognition with bounding boxes & confidence (EasyOCR active)"
            ),
            "xception": ModelInfo(
                name="Xception Facial Manipulation Detector",
                architecture="XceptionNet (Separable Convolutions)",
                version="1.0",
                status=ModelStatusEnum.MODEL_NOT_READY.value,
                device=DEVICE,
                weights_source="RamadhanZome/deepfake-xception (FFHQ + StyleGAN 140k dataset)" if os.path.exists(XCEPTION_WEIGHTS_PATH) else "NONE",
                is_deepfake_calibrated=False,
                supported_languages=["N/A"],
                notes="Binary facial deepfake classification. Trained only on FFHQ + StyleGAN 140k dataset. EXPERIMENTAL: Not calibrated for general in-the-wild deepfakes or FaceForensics++."
            ),
            "aasist": ModelInfo(
                name="AASIST Audio Anti-Spoofing",
                architecture="Integrated Spectro-Temporal Graph Attention Network",
                version="1.0",
                status=ModelStatusEnum.MODEL_NOT_READY.value,
                device=DEVICE,
                weights_source="SpeechAntiSpoofingBenchmarks/AASIST (ASVspoof 2019 LA)" if os.path.exists(AASIST_WEIGHTS_PATH) else "NONE",
                is_deepfake_calibrated=False,
                supported_languages=["all"],
                notes="16kHz raw waveform synthetic voice detection. EXPERIMENTAL: Trained on ASVspoof 2019 LA. Not calibrated for out-of-domain historical audio or diverse acoustic channels."
            ),
            "whisper": ModelInfo(
                name="Faster-Whisper Speech Recognition",
                architecture=f"OpenAI Whisper ({WHISPER_MODEL_SIZE}) via CTranslate2",
                version="1.2.1",
                status=ModelStatusEnum.NOT_LOADED.value,
                device=DEVICE,
                weights_source=f"Systran/faster-whisper-{WHISPER_MODEL_SIZE}",
                is_deepfake_calibrated=False,
                supported_languages=["ta", "en", "multilingual"],
                notes="Audio-to-text transcription with timestamped segments"
            )
        }

    def update_status(self, model_key: str, status: ModelStatusEnum, notes: str = "", calibrated: bool = None):
        if model_key in self._models:
            self._models[model_key].status = status.value
            if notes:
                self._models[model_key].notes = notes
            if calibrated is not None:
                self._models[model_key].is_deepfake_calibrated = calibrated

    def get_model(self, model_key: str) -> ModelInfo:
        return self._models.get(model_key)

    def get_all(self) -> Dict[str, ModelInfo]:
        return self._models


registry = ModelRegistry()
