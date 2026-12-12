import os
from pathlib import Path
import torch

BASE_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)

HOST = os.getenv("ML_HOST", "0.0.0.0")
PORT = int(os.getenv("ML_PORT", "8000"))

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"

MURIL_MODEL_ID = os.getenv("MURIL_MODEL_ID", "google/muril-base-cased")
MURIL_CHECKPOINT_PATH = os.getenv("MURIL_CHECKPOINT_PATH", str(MODELS_DIR / "muril_nli"))

XCEPTION_WEIGHTS_PATH = os.getenv("XCEPTION_WEIGHTS_PATH", str(MODELS_DIR / "xception_deepfake.pth"))
AASIST_WEIGHTS_PATH = os.getenv("AASIST_WEIGHTS_PATH", str(MODELS_DIR / "aasist.pth"))
WHISPER_MODEL_SIZE = os.getenv("WHISPER_MODEL_SIZE", "base")

OCR_ENGINE_PREFERENCE = os.getenv("OCR_ENGINE_PREFERENCE", "easyocr") # "easyocr" or "paddleocr"

