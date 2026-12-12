import io
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional, Dict

from .config import HOST, PORT, DEVICE
from .schemas import (
    HealthResponse,
    OCRResponse,
    ASRResponse,
    ClaimEvidenceRequest,
    ClaimEvidenceResponse,
    MediaImageResponse,
    MediaVideoResponse,
    MediaAudioResponse,
    ModelInfo
)
from .model_registry import registry
from .services.muril_service import muril_service
from .services.ocr_service import ocr_service
from .services.xception_service import xception_service
from .services.aasist_service import aasist_service
from .services.asr_service import asr_service
from .services.video_service import video_service

app = FastAPI(
    title="Vision Thamizha ML Inference Service",
    description="Real deep-learning microservice for bilingual Tamil/English fact-checking, OCR, ASR, MuRIL NLI, Xception deepfakes, and AASIST audio spoofing.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health", response_model=HealthResponse)
def get_health():
    return HealthResponse(
        status="healthy",
        service="Vision Thamizha Deep Learning Microservice",
        device=DEVICE,
        models=registry.get_all()
    )

@app.get("/models", response_model=Dict[str, ModelInfo])
def get_models():
    return registry.get_all()

@app.post("/ocr/image", response_model=OCRResponse)
async def ocr_image(file: UploadFile = File(...)):
    """
    Extracts Tamil and English text from an uploaded image with bounding boxes and confidence.
    """
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty file uploaded.")
    return ocr_service.extract_text(contents)

@app.post("/asr/transcribe", response_model=ASRResponse)
async def transcribe_audio(file: UploadFile = File(...), language: Optional[str] = Form(None)):
    """
    Transcribes Tamil and English speech to text with timestamps and language probability.
    """
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty audio file uploaded.")
    return asr_service.transcribe(contents, language=language)

@app.post("/claim-evidence/classify", response_model=ClaimEvidenceResponse)
async def classify_claim_evidence(req: ClaimEvidenceRequest):
    """
    MuRIL Sequence Classification: Premise = Evidence, Hypothesis = Claim.
    Returns SUPPORTS, CONTRADICTS, or NEUTRAL.
    """
    if not req.claim.strip() or not req.evidence.strip():
        raise HTTPException(status_code=400, detail="Both claim and evidence are required.")
    return muril_service.classify_claim_evidence(req.claim.strip(), req.evidence.strip())

@app.post("/media/image", response_model=MediaImageResponse)
async def analyze_image_media(file: UploadFile = File(...)):
    """
    Full multimodal image analysis:
    1. Face detection & facial manipulation check (Xception)
    2. Embedded text extraction (Bilingual OCR)
    """
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty image file uploaded.")
    
    media_res = xception_service.analyze_image(contents)
    ocr_res = ocr_service.extract_text(contents)
    media_res.ocr_result = ocr_res
    return media_res

@app.post("/media/video", response_model=MediaVideoResponse)
async def analyze_video_media(file: UploadFile = File(...)):
    """
    Full multimodal video analysis:
    1. Keyframe extraction
    2. Facial manipulation assessment
    3. Audio track transcription (faster-whisper)
    """
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty video file uploaded.")
    return video_service.analyze_video(contents)

@app.post("/media/audio", response_model=MediaAudioResponse)
async def analyze_audio_media(file: UploadFile = File(...)):
    """
    Full multimodal audio analysis:
    1. AASIST synthetic voice / spoofing check
    2. Speech transcription (faster-whisper)
    """
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty audio file uploaded.")

    # Step 1: Transcribe
    asr_res = asr_service.transcribe(contents)
    # Step 2: AASIST spoof check
    return aasist_service.analyze_audio(contents, transcript=asr_res.transcript if asr_res.transcript else None)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=HOST, port=PORT, reload=False)
