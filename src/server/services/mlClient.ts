import dotenv from 'dotenv';
dotenv.config();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

export interface MLModelInfo {
  name: string;
  architecture: string;
  version: string;
  status: string;
  device: string;
  weights_source: string;
  is_deepfake_calibrated: boolean;
  supported_languages: string[];
  notes: string;
}

export interface MLHealthResponse {
  status: string;
  service: string;
  device: string;
  models: Record<string, MLModelInfo>;
}

export interface MLOCRBlock {
  text: string;
  confidence: number;
  bbox: number[][];
  language: string;
}

export interface MLOCRResponse {
  extracted_text: string;
  blocks: MLOCRBlock[];
  languages_detected: string[];
  average_confidence: number;
  engine: string;
}

export interface MLASRResponse {
  transcript: string;
  language: string;
  language_probability: number;
  duration_seconds: number;
  segments: Array<{ id: number; start: number; end: number; text: string }>;
}

export interface MLClaimEvidenceResponse {
  label: 'SUPPORTS' | 'CONTRADICTS' | 'NEUTRAL';
  probabilities: Record<string, number>;
  premise: string;
  hypothesis: string;
  model_status: string;
  is_fine_tuned: boolean;
  confidence_score: number;
}

export interface MLMediaImageResponse {
  faces_detected: number;
  face_boxes: number[][];
  manipulation_detected: boolean | null;
  manipulation_probability: number | null;
  deepfake_status: string;
  is_deepfake_calibrated: boolean;
  explanation: string;
  ocr_result?: MLOCRResponse;
}

export interface MLMediaVideoResponse {
  duration_seconds: number;
  frames_analyzed: number;
  faces_detected_total: number;
  deepfake_status: string;
  is_deepfake_calibrated: boolean;
  frame_results: any[];
  transcript?: string;
  explanation: string;
}

export interface MLMediaAudioResponse {
  duration_seconds: number;
  sample_rate: number;
  spoof_status: string;
  is_spoof_calibrated: boolean;
  spoof_probability?: number;
  prediction?: string;
  transcript?: string;
  explanation: string;
}

function dataUrlToBuffer(dataUrlOrBase64: string, defaultMime: string = 'image/png'): { buffer: Buffer; mimeType: string } {
  let base64Data = dataUrlOrBase64;
  let mimeType = defaultMime;

  const match = dataUrlOrBase64.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    mimeType = match[1];
    base64Data = match[2];
  }

  const buffer = Buffer.from(base64Data, 'base64');
  return { buffer, mimeType };
}

export async function checkMLHealth(): Promise<MLHealthResponse | null> {
  try {
    const res = await fetch(`${ML_SERVICE_URL}/health`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    return (await res.json()) as MLHealthResponse;
  } catch (err) {
    return null;
  }
}

export async function getMLModels(): Promise<Record<string, MLModelInfo> | null> {
  try {
    const res = await fetch(`${ML_SERVICE_URL}/models`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, MLModelInfo>;
  } catch (err) {
    return null;
  }
}

export async function runMLOCR(imageBase64: string, mimeType: string = 'image/png'): Promise<MLOCRResponse> {
  const { buffer, mimeType: resolvedMime } = dataUrlToBuffer(imageBase64, mimeType);
  const formData = new FormData();
  const blob = new Blob([buffer], { type: resolvedMime });
  formData.append('file', blob, 'image.png');

  const res = await fetch(`${ML_SERVICE_URL}/ocr/image`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`ML OCR Service failed: ${res.status} ${errorText}`);
  }

  return (await res.json()) as MLOCRResponse;
}

export async function runMLASR(audioBase64: string, mimeType: string = 'audio/mp3', language?: string): Promise<MLASRResponse> {
  const { buffer, mimeType: resolvedMime } = dataUrlToBuffer(audioBase64, mimeType);
  const formData = new FormData();
  const blob = new Blob([buffer], { type: resolvedMime });
  formData.append('file', blob, 'audio.wav');
  if (language) {
    formData.append('language', language);
  }

  const res = await fetch(`${ML_SERVICE_URL}/asr/transcribe`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`ML ASR Service failed: ${res.status} ${errorText}`);
  }

  return (await res.json()) as MLASRResponse;
}

export async function runMLClaimEvidence(claim: string, evidence: string): Promise<MLClaimEvidenceResponse> {
  const res = await fetch(`${ML_SERVICE_URL}/claim-evidence/classify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ claim, evidence }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`ML MuRIL Service failed: ${res.status} ${errorText}`);
  }

  return (await res.json()) as MLClaimEvidenceResponse;
}

export async function runMLImageAnalysis(imageBase64: string, mimeType: string = 'image/png'): Promise<MLMediaImageResponse> {
  const { buffer, mimeType: resolvedMime } = dataUrlToBuffer(imageBase64, mimeType);
  const formData = new FormData();
  const blob = new Blob([buffer], { type: resolvedMime });
  formData.append('file', blob, 'image.png');

  const res = await fetch(`${ML_SERVICE_URL}/media/image`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`ML Media Image Service failed: ${res.status} ${errorText}`);
  }

  return (await res.json()) as MLMediaImageResponse;
}

export async function runMLVideoAnalysis(videoBuffer: Buffer, filename: string = 'video.mp4'): Promise<MLMediaVideoResponse> {
  const formData = new FormData();
  const blob = new Blob([videoBuffer], { type: 'video/mp4' });
  formData.append('file', blob, filename);

  const res = await fetch(`${ML_SERVICE_URL}/media/video`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`ML Media Video Service failed: ${res.status} ${errorText}`);
  }

  return (await res.json()) as MLMediaVideoResponse;
}

export async function runMLAudioAnalysis(audioBase64: string, mimeType: string = 'audio/mp3'): Promise<MLMediaAudioResponse> {
  const { buffer, mimeType: resolvedMime } = dataUrlToBuffer(audioBase64, mimeType);
  const formData = new FormData();
  const blob = new Blob([buffer], { type: resolvedMime });
  formData.append('file', blob, 'audio.wav');

  const res = await fetch(`${ML_SERVICE_URL}/media/audio`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`ML Media Audio Service failed: ${res.status} ${errorText}`);
  }

  return (await res.json()) as MLMediaAudioResponse;
}
