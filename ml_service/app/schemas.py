from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class ModelStatusEnum(str, Enum):
    NOT_LOADED = "NOT_LOADED"
    READY = "READY"
    EXPERIMENTAL = "EXPERIMENTAL"
    MODEL_NOT_READY = "MODEL_NOT_READY"
    FAILED = "FAILED"
    INCONCLUSIVE = "INCONCLUSIVE"

class ModelInfo(BaseModel):
    name: str
    architecture: str
    version: str
    status: str
    device: str
    weights_source: str
    is_deepfake_calibrated: bool = False
    supported_languages: List[str] = Field(default_factory=list)
    notes: str = ""

class HealthResponse(BaseModel):
    status: str
    service: str
    device: str
    models: Dict[str, ModelInfo]

class OCRBlock(BaseModel):
    text: str
    confidence: float
    bbox: List[List[float]]
    language: str

class OCRResponse(BaseModel):
    extracted_text: str
    blocks: List[OCRBlock]
    languages_detected: List[str]
    average_confidence: float
    engine: str

class ASRSegment(BaseModel):
    id: int
    start: float
    end: float
    text: str

class ASRResponse(BaseModel):
    transcript: str
    language: str
    language_probability: float
    duration_seconds: float
    segments: List[ASRSegment]

class ClaimEvidenceRequest(BaseModel):
    claim: str
    evidence: str

class ClaimEvidenceResponse(BaseModel):
    label: str  # "SUPPORTS" | "CONTRADICTS" | "NEUTRAL"
    probabilities: Dict[str, float]
    premise: str
    hypothesis: str
    model_status: str
    is_fine_tuned: bool
    confidence_score: float
    warning: Optional[str] = None

class MediaImageResponse(BaseModel):
    faces_detected: int
    face_boxes: List[List[int]]
    manipulation_detected: Optional[bool] = None
    manipulation_probability: Optional[float] = None
    deepfake_status: str
    is_deepfake_calibrated: bool
    explanation: str
    ocr_result: Optional[OCRResponse] = None

class MediaVideoResponse(BaseModel):
    duration_seconds: float
    frames_analyzed: int
    faces_detected_total: int
    deepfake_status: str
    is_deepfake_calibrated: bool
    frame_results: List[Dict[str, Any]]
    transcript: Optional[str] = None
    explanation: str

class MediaAudioResponse(BaseModel):
    duration_seconds: float
    sample_rate: int
    spoof_status: str
    is_spoof_calibrated: bool
    spoof_probability: Optional[float] = None
    prediction: Optional[str] = None
    transcript: Optional[str] = None
    explanation: str

