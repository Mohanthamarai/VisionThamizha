import io
import pytest
import numpy as np
from PIL import Image, ImageDraw
import soundfile as sf
from fastapi.testclient import TestClient
from ml_service.app.main import app
from ml_service.app.schemas import ModelStatusEnum

client = TestClient(app)


def create_dummy_image(text="TEST OCR"):
    img = Image.new("RGB", (300, 100), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((20, 40), text, fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return buf.getvalue()


def create_dummy_audio():
    # 2 seconds of 440Hz sine wave at 16kHz
    sr = 16000
    t = np.linspace(0, 2, sr * 2, endpoint=False)
    data = 0.5 * np.sin(2 * np.pi * 440 * t).astype(np.float32)
    buf = io.BytesIO()
    sf.write(buf, data, sr, format="WAV")
    buf.seek(0)
    return buf.getvalue()


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "models" in data
    assert "muril" in data["models"]
    assert "ocr" in data["models"]
    assert "xception" in data["models"]
    assert "aasist" in data["models"]
    assert "whisper" in data["models"]


def test_models_registry():
    response = client.get("/models")
    assert response.status_code == 200
    models = response.json()
    assert len(models) >= 5
    for key, info in models.items():
        assert "architecture" in info
        assert "status" in info
        assert "device" in info


def test_ocr_endpoint():
    img_bytes = create_dummy_image("Vision Thamizha")
    response = client.post(
        "/ocr/image",
        files={"file": ("test.png", img_bytes, "image/png")}
    )
    assert response.status_code == 200
    data = response.json()
    assert "extracted_text" in data
    assert "blocks" in data
    assert "languages_detected" in data
    assert "average_confidence" in data
    assert data["engine"] == "easyocr"


def test_claim_evidence_classification():
    payload = {
        "claim": "Tata is building a fab in Dholera.",
        "evidence": "Tata Electronics is constructing a commercial semiconductor fab in Dholera Gujarat."
    }
    response = client.post("/claim-evidence/classify", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "label" in data
    assert data["label"] in ["SUPPORTS", "CONTRADICTS", "NEUTRAL"]
    assert "probabilities" in data
    assert "model_status" in data
    assert data["model_status"] in [ModelStatusEnum.READY.value, ModelStatusEnum.EXPERIMENTAL.value]
    assert data["is_fine_tuned"] is True
    assert isinstance(data["confidence_score"], float)
    assert 0.0 <= data["confidence_score"] <= 1.0
    prob_sum = sum(data["probabilities"].values())
    assert 0.98 <= prob_sum <= 1.02


def test_claim_evidence_tamil_inference():
    payload = {
        "claim": "டாடா நிறுவனம் தோலேராவில் செமிகண்டக்டர் ஆலை அமைக்கிறது.",
        "evidence": "டாடா எலக்ட்ரானிக்ஸ் நிறுவனம் குஜராத்தின் தோலேராவில் இந்தியாவின் முதல் பெரிய செமிகண்டக்டர் ஃபேப் ஆலையை அமைத்து வருகிறது."
    }
    response = client.post("/claim-evidence/classify", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["label"] in ["SUPPORTS", "CONTRADICTS", "NEUTRAL"]
    assert data["model_status"] in [ModelStatusEnum.READY.value, ModelStatusEnum.EXPERIMENTAL.value]
    assert data["is_fine_tuned"] is True
    assert "probabilities" in data
    assert len(data["probabilities"]) == 3


def test_media_image_inference():
    img_bytes = create_dummy_image("No human face")
    response = client.post(
        "/media/image",
        files={"file": ("test.png", img_bytes, "image/png")}
    )
    assert response.status_code == 200
    data = response.json()
    assert "deepfake_status" in data
    assert "is_deepfake_calibrated" in data
    # EXPERIMENTAL: Xception is trained only on StyleGAN/FFHQ, not calibrated for general deepfakes
    assert data["is_deepfake_calibrated"] is False
    # If no face detected, must return INCONCLUSIVE rather than fake 0%
    if data["faces_detected"] == 0:
        assert data["deepfake_status"] == "INCONCLUSIVE"
        assert data["manipulation_detected"] is None


def test_media_audio_inference():
    audio_bytes = create_dummy_audio()
    response = client.post(
        "/media/audio",
        files={"file": ("test.wav", audio_bytes, "audio/wav")}
    )
    assert response.status_code == 200
    data = response.json()
    assert "spoof_status" in data
    assert "duration_seconds" in data
    # EXPERIMENTAL: AASIST is trained on ASVspoof 2019 LA, not calibrated for out-of-domain historical audio
    assert data["is_spoof_calibrated"] is False
    assert data["spoof_status"] in ["SPOOF_DETECTED", "BONA_FIDE", "INCONCLUSIVE"]
    if data["spoof_probability"] is not None:
        assert 0.0 <= data["spoof_probability"] <= 1.0
