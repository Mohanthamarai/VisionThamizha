import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { 
  runVerificationPipeline, 
  processImageOCR, 
  processAudioTranscription, 
  isGroundedVerificationAvailable,
  getLastKnownProviderStatus,
  runControlledDiagnostic
} from './src/server/services/geminiService';
import { TAMIL_SOURCE_DATABASE } from './src/server/services/sources';
import { TAMIL_BENCHMARK_DATASET, evaluateMLPipelines } from './src/server/services/dataset';
import { AnalysisResult, SourceInfo } from './src/types';
import {
  saveAnalysis,
  getAnalysisById as dbGetAnalysisById,
  getRecentAnalyses as dbGetRecentAnalyses,
  getAllSources as dbGetAllSources,
  saveOrUpdateSource as dbSaveOrUpdateSource,
  logMLAudit
} from './src/server/db/database';
import {
  checkMLHealth,
  getMLModels,
  runMLOCR,
  runMLASR,
  runMLClaimEvidence,
  runMLImageAnalysis,
  runMLVideoAnalysis,
  runMLAudioAnalysis
} from './src/server/services/mlClient';

dotenv.config();

const app = express();
const PORT = 3000;

// Body parser (supports larger base64 uploads for images and audio clips)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Raw buffer parser for video uploads
app.use('/api/ml/media/video', express.raw({ type: ['video/*', 'application/octet-stream'], limit: '100mb' }));

// API Health: reports service readiness, provider status, and deep learning microservice status
app.get('/api/health', async (_req, res) => {
  const mlHealth = await checkMLHealth();
  res.json({
    status: 'ok',
    service: 'Vision Thamizha AI Backend',
    grounded_verification_available: isGroundedVerificationAvailable(),
    provider_status: getLastKnownProviderStatus(),
    configured_model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    pipeline: 'Google Search Grounding (Gemini) + MuRIL + PaddleOCR/EasyOCR + Xception + AASIST + Faster-Whisper',
    ml_microservice: mlHealth ? {
      available: true,
      service: mlHealth.service,
      device: mlHealth.device,
      models: mlHealth.models,
    } : {
      available: false,
      message: 'Python ML service offline or starting up on port 8000',
    },
    database: 'SQLite (node:sqlite) persistent storage',
    timestamp: new Date().toISOString(),
  });
});

// Manual Provider Diagnostic
app.get('/api/diagnostic/gemini', async (_req, res) => {
  try {
    const diagnostic = await runControlledDiagnostic();
    return res.json(diagnostic);
  } catch (err: any) {
    return res.status(500).json({
      error: 'Diagnostic failed to execute',
      details: err?.message || String(err),
    });
  }
});

// ==================== ML MICROSERVICE GATEWAY ====================

// Get all ML Model statuses
app.get('/api/ml/models', async (_req, res) => {
  try {
    const models = await getMLModels();
    if (!models) {
      return res.status(503).json({ error: 'Python ML service is not reachable at http://127.0.0.1:8000' });
    }
    return res.json(models);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to query ML models' });
  }
});

// Real OCR Endpoint (Image -> Tamil/English Bounding Boxes & Text)
app.post('/api/ml/ocr', async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'imageBase64 is required' });
    }
    const ocrResult = await runMLOCR(imageBase64, mimeType || 'image/png');
    logMLAudit('ocr', 'extract_text', 'success', { detected_langs: ocrResult.languages_detected });
    return res.json(ocrResult);
  } catch (err: any) {
    logMLAudit('ocr', 'extract_text', 'error', err.message);
    return res.status(500).json({ error: err.message || 'OCR processing failed' });
  }
});

// Real ASR Endpoint (Audio -> Tamil/English Speech-to-Text)
app.post('/api/ml/asr', async (req, res) => {
  try {
    const { audioBase64, mimeType, language } = req.body;
    if (!audioBase64) {
      return res.status(400).json({ error: 'audioBase64 is required' });
    }
    const asrResult = await runMLASR(audioBase64, mimeType || 'audio/mp3', language);
    logMLAudit('asr', 'transcribe', 'success', { language: asrResult.language, duration: asrResult.duration_seconds });
    return res.json(asrResult);
  } catch (err: any) {
    logMLAudit('asr', 'transcribe', 'error', err.message);
    return res.status(500).json({ error: err.message || 'ASR transcription failed' });
  }
});

// Real MuRIL Entailment Endpoint (Claim + Evidence -> SUPPORTS | CONTRADICTS | NEUTRAL)
app.post('/api/ml/claim-evidence', async (req, res) => {
  try {
    const { claim, evidence } = req.body;
    if (!claim || !evidence) {
      return res.status(400).json({ error: 'Both claim and evidence are required' });
    }
    const nliResult = await runMLClaimEvidence(claim, evidence);
    logMLAudit('muril', 'classify', 'success', { label: nliResult.label });
    return res.json(nliResult);
  } catch (err: any) {
    logMLAudit('muril', 'classify', 'error', err.message);
    return res.status(500).json({ error: err.message || 'MuRIL classification failed' });
  }
});

// Multimodal Image Analysis (Faces + Deepfake Check + OCR)
app.post('/api/ml/media/image', async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'imageBase64 is required' });
    }
    const mediaRes = await runMLImageAnalysis(imageBase64, mimeType || 'image/png');
    logMLAudit('image_analysis', 'analyze', 'success', { faces: mediaRes.faces_detected });
    return res.json(mediaRes);
  } catch (err: any) {
    logMLAudit('image_analysis', 'analyze', 'error', err.message);
    return res.status(500).json({ error: err.message || 'Image media analysis failed' });
  }
});

// Multimodal Video Analysis (Keyframes + Deepfake Check + ASR)
app.post('/api/ml/media/video', async (req, res) => {
  try {
    const videoBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body);
    if (!videoBuffer || videoBuffer.length === 0) {
      return res.status(400).json({ error: 'Video file buffer is required' });
    }
    const mediaRes = await runMLVideoAnalysis(videoBuffer, 'uploaded_video.mp4');
    logMLAudit('video_analysis', 'analyze', 'success', { frames: mediaRes.frames_analyzed });
    return res.json(mediaRes);
  } catch (err: any) {
    logMLAudit('video_analysis', 'analyze', 'error', err.message);
    return res.status(500).json({ error: err.message || 'Video media analysis failed' });
  }
});

// Multimodal Audio Analysis (AASIST Spoof Check + ASR)
app.post('/api/ml/media/audio', async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body;
    if (!audioBase64) {
      return res.status(400).json({ error: 'audioBase64 is required' });
    }
    const mediaRes = await runMLAudioAnalysis(audioBase64, mimeType || 'audio/mp3');
    logMLAudit('audio_analysis', 'analyze', 'success', { spoof_status: mediaRes.spoof_status });
    return res.json(mediaRes);
  } catch (err: any) {
    logMLAudit('audio_analysis', 'analyze', 'error', err.message);
    return res.status(500).json({ error: err.message || 'Audio media analysis failed' });
  }
});

// ==================== END ML MICROSERVICE GATEWAY ====================

// Analyze Direct Text Claim
app.post('/api/analyze/text', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text input is required' });
    }

    const result = await runVerificationPipeline(text.trim(), 'text');
    saveAnalysis(result);
    return res.json(result);
  } catch (err: any) {
    console.error('Text Analysis Error:', err);
    return res.status(500).json({ error: err.message || 'Verification pipeline failed' });
  }
});

// Analyze News / Article URL
app.post('/api/analyze/url', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({ error: 'Valid URL input is required' });
    }

    const result = await runVerificationPipeline(url.trim(), 'url');
    saveAnalysis(result);
    return res.json(result);
  } catch (err: any) {
    console.error('URL Analysis Error:', err);
    return res.status(500).json({ error: err.message || 'URL verification failed' });
  }
});

// Analyze Image / Screenshot OCR (Uses Real ML Microservice when available)
app.post('/api/analyze/image', async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Image base64 data is required' });
    }

    let extractedTamilText = '';
    let ocrBlocks: any[] = [];
    let avgConfidence = 0.0;
    let languagesDetected: string[] = [];

    // Try real ML OCR service first
    try {
      const ocrRes = await runMLOCR(imageBase64, mimeType || 'image/png');
      extractedTamilText = ocrRes.extracted_text;
      ocrBlocks = ocrRes.blocks;
      avgConfidence = ocrRes.average_confidence;
      languagesDetected = ocrRes.languages_detected;
    } catch (mlErr: any) {
      console.warn('ML OCR failed or offline, using server fallback:', mlErr.message);
      extractedTamilText = await processImageOCR(imageBase64, mimeType || 'image/png');
    }

    // Step 2: Verification Pipeline on extracted text
    const result = await runVerificationPipeline(extractedTamilText, 'image');
    
    // Attach OCR metadata to result
    const enrichedResult = {
      ...result,
      extractedText: extractedTamilText,
      ocr_blocks: ocrBlocks,
      ocr_confidence: avgConfidence,
      ocr_languages: languagesDetected,
    };

    saveAnalysis(result);
    return res.json(enrichedResult);
  } catch (err: any) {
    console.error('Image Analysis Error:', err);
    return res.status(500).json({ error: err.message || 'Image analysis failed' });
  }
});

// Analyze Spoken Audio Transcript (Uses Real Faster-Whisper ASR when available)
app.post('/api/analyze/audio', async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body;
    if (!audioBase64) {
      return res.status(400).json({ error: 'Audio base64 data is required' });
    }

    let transcript = '';
    let asrSegments: any[] = [];
    let asrLanguage = 'ta';

    // Try real faster-whisper ASR microservice first
    try {
      const asrRes = await runMLASR(audioBase64, mimeType || 'audio/mp3');
      transcript = asrRes.transcript;
      asrSegments = asrRes.segments;
      asrLanguage = asrRes.language;
    } catch (mlErr: any) {
      console.warn('ML ASR failed or offline, using server fallback:', mlErr.message);
      transcript = await processAudioTranscription(audioBase64, mimeType || 'audio/mp3');
    }

    // Step 2: Verification Pipeline on transcript
    const result = await runVerificationPipeline(transcript, 'audio');
    
    const enrichedResult = {
      ...result,
      transcript,
      asr_segments: asrSegments,
      asr_language: asrLanguage,
    };

    saveAnalysis(result);
    return res.json(enrichedResult);
  } catch (err: any) {
    console.error('Audio Analysis Error:', err);
    return res.status(500).json({ error: err.message || 'Audio analysis failed' });
  }
});

// Get Analysis by ID (from SQLite)
app.get('/api/analysis/:id', (req, res) => {
  const { id } = req.params;
  const analysis = dbGetAnalysisById(id);
  if (!analysis) {
    return res.status(404).json({ error: 'Analysis record not found' });
  }
  return res.json(analysis);
});

// Get Recent Analyses (from SQLite)
app.get('/api/analyses', (req, res) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
  const list = dbGetRecentAnalyses(limit);
  return res.json(list);
});

// Get Sources Directory (from SQLite)
app.get('/api/sources', (_req, res) => {
  const sources = dbGetAllSources();
  return res.json(sources);
});

// Add or Update Custom Source (in SQLite)
app.post('/api/sources', (req, res) => {
  const { name, domain, tier, reliability_score, category, description } = req.body;
  if (!name || !domain) {
    return res.status(400).json({ error: 'Source name and domain are required' });
  }

  const sourceData: SourceInfo = {
    name,
    domain: domain.toLowerCase(),
    tier: tier || 'Tier 4',
    reliability_score: Number(reliability_score) || 0.60,
    category: category || 'Custom Registered Outlet',
    is_verified_media: false,
    description,
  };

  dbSaveOrUpdateSource(sourceData);
  return res.json({ success: true, source: sourceData });
});

// Get Benchmark Dataset
app.get('/api/ml/dataset', (_req, res) => {
  return res.json(TAMIL_BENCHMARK_DATASET);
});

// Evaluate ML Pipelines Comparison
app.post('/api/ml/evaluate', (_req, res) => {
  const metrics = evaluateMLPipelines();
  return res.json(metrics);
});

// Start Express server with Vite middleware in dev / static in prod
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vision Thamizha fullstack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
