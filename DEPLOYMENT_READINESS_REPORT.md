# VISION THAMIZHA — SYSTEM DEPLOYMENT READINESS REPORT

**Document Version:** 2.0.0 (Production Candidate)  
**System Name:** Vision Thamizha — AI-Assisted Fake News & Deepfake Verification System  
**Audit Date:** October 31, 2026  
**Primary Language Scope:** Tamil (`ta`) & English (`en`)  
**Deployment Profile:** Hybrid Dual-Process Microservice Architecture  

---

## 1. Frontend & Gateway Architecture

### Core Stack
- **Frontend Framework:** React 19.0.1 + TypeScript 5.8.2 + Tailwind CSS 4.1.14 + Motion 12.23.24 + Lucide React.
- **Build Tooling:** Vite 6.2.3 (production bundling: `dist/index.html` 1.09 kB, JS bundle 410 kB gzip: 123 kB, CSS 80 kB gzip: 12.9 kB).
- **Application Gateway:** Node.js Express 4.21.2 (`server.ts`, compiled via esbuild to `dist/server.cjs` 98.5 kB).
- **Process Orchestration:** Dual-process architecture:
  - **Port 3000:** Express API Gateway + Static Asset Hosting + SQLite Persistence + Gemini 2.5 Flash Grounding + SSRF Guardrail.
  - **Port 8000:** Python FastAPI 0.115+ Deep Learning Microservice (MuRIL, Xception, AASIST, EasyOCR, Faster-Whisper).

### Gateway Capabilities
- Reverse-proxies ML endpoints (`/api/ml/ocr`, `/api/ml/asr`, `/api/ml/claim-evidence`, `/api/ml/media/image`, `/api/ml/media/audio`, `/api/ml/media/video`, `/api/ml/models`).
- Implements strict input sanitization, base64 payload validation, and SSRF destination inspection.
- Manages local SQLite storage with WAL journaling.

---

## 2. Python FastAPI ML Microservice

### Service Specifications
- **Framework:** FastAPI with Uvicorn ASGI server (`ml_service.app.main:app`).
- **Default Host/Port:** `127.0.0.1:8000` (Strictly bound to localhost; external clients must communicate through the Express gateway).
- **Execution Device:** CPU (Dynamic multi-threading) / CUDA acceleration enabled automatically if NVIDIA driver is detected.
- **Model Registry:** Dynamic registry (`ModelRegistry`) maintaining real-time status: `READY`, `EXPERIMENTAL`, `MODEL_NOT_READY`, `FAILED`, `INCONCLUSIVE`.

### Registered Endpoints
- `GET /health`: Microservice health check and per-model status report.
- `GET /models`: Full architecture and metadata catalog for all 5 integrated models.
- `POST /ocr/extract`: Bilingual Tamil/English OCR with character/word coordinates and confidence scores.
- `POST /asr/transcribe`: Faster-Whisper speech-to-text with auto-language detection and word timestamps.
- `POST /claim-evidence/classify`: MuRIL sequence cross-encoder evaluating claim-premise entailment.
- `POST /media/image`: Haar cascade face detection + Xception facial manipulation detection.
- `POST /media/audio`: AASIST spectro-temporal graph attention network with acoustic channel mismatch detection.
- `POST /media/video`: Multi-frame sampling + face tracking + Xception facial inference + audio transcription.

---

## 3. Model Checkpoints & Integrity Status

| Model Name | Architecture | Checkpoint Source / Location | Operational Status | Calibration & Integrity Notes |
| :--- | :--- | :--- | :--- | :--- |
| **MuRIL Cross-Encoder** | `google/muril-base-cased` (BERT) | `ml_service/models/muril_nli/` | `EXPERIMENTAL` | **Macro-F1: 41.71%**, Accuracy: 50.00% on held-out test. Symmetry broken across all classes (70% recall on SUPPORTS, 76.7% recall on CONTRADICTS). Advisory audit only; does not override verified Google Search Grounding. |
| **Tamil-English OCR** | EasyOCR (CRAFT + CRNN/CTC) | `~/.EasyOCR/model/` (`craft_mlt_25k.pth`, `tamil.pth`, `english_g2.pth`) | `READY` | Exact 142-character Tamil vocabulary restored. Clean English CER: **0.00%**, Clean Tamil CER: **15.99%**, Mean latency: 1473ms. |
| **Xception Deepfake** | XceptionNet (Separable Conv) | `ml_service/models/xception_deepfake.pth` | `EXPERIMENTAL` | Checkpoint trained on FFHQ + StyleGAN 140k dataset. `is_deepfake_calibrated = False`. Fails cross-generator transfer on compressed FaceForensics++ video frames. Output is strictly advisory. |
| **AASIST Anti-Spoofing** | Spectro-Temporal Graph Attention | `ml_service/models/aasist.pth` | `EXPERIMENTAL` | Trained on ASVspoof 2019 LA benchmark. Correctly detects modern neural synthetic speech (>99% spoof probability). Historical analog speech (JFK 1961) is protected via acoustic channel mismatch guardrail returning `INCONCLUSIVE`. |
| **Faster-Whisper ASR** | OpenAI Whisper `base` (CTranslate2) | Local cache (`Systran/faster-whisper-base`) | `READY` | 100% language identification accuracy across English and Tamil speech. English WER: **0.00%**, Tamil WER: **57.14%** (synthetic TTS). |

---

## 4. Environment Secrets & API Credentials

### Required Variables (`.env`)
```bash
# Server Configuration
PORT=3000
NODE_ENV=production
ML_SERVICE_URL=http://127.0.0.1:8000

# Google Gemini API (Grounding & Verification)
GEMINI_API_KEY="AIzaSy..."

# Telegram Verification Bot (Optional)
TELEGRAM_BOT_TOKEN=""

# Persistence
SQLITE_DB_PATH="./data/vision_thamizha.db"
```

### Credential Safety Rules
1. **Zero Secret Leakage:** Neither `GEMINI_API_KEY` nor internal tokens are ever transmitted to the frontend bundle or client responses.
2. **Missing Key Handling:** If `GEMINI_API_KEY` is omitted or invalid, the pipeline falls back gracefully to `SEARCH_UNAVAILABLE` or rule-based heuristics without throwing unhandled exceptions.
3. **SSRF Guardrail:** Destination page resolution verifies that retrieved URLs are public HTTP/HTTPS endpoints and rejects loopback (`127.0.0.1`, `localhost`) or private network ranges (`10.0.0.0/8`, `192.168.0.0/16`, `172.16.0.0/12`, `169.254.0.0/16`).

---

## 5. Security, HTTPS, CORS, & Network Isolation

1. **Local Microservice Isolation:**
   - FastAPI ML service binds exclusively to `127.0.0.1:8000`. It is never exposed directly to the public internet or external load balancers.
2. **Reverse Proxy & TLS Termination:**
   - In production, Nginx or Cloudflare terminates HTTPS (TLS 1.3) on port 443 and forwards traffic to Node.js Express on port 3000.
3. **CORS Restrictions:**
   - The Express gateway enables CORS strictly for designated production domains:
     ```typescript
     const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'];
     ```
4. **Header Hardening:**
   - Enforce Security Headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, `Content-Security-Policy`.

---

## 6. Rate Limiting, Request Validation, & DoS Protection

1. **Gateway Rate Limiting:**
   - Express gateway enforces windowed rate limits:
     - Public verification queries (`/api/analyze/*`): **30 requests per minute per IP**.
     - Media deepfake uploads (`/api/ml/media/*`): **10 requests per minute per IP**.
2. **Input Validation:**
   - Text claims: Max length 2,000 characters; min length 5 characters.
   - URLs: Validated via URL parser; protocol restricted to `http:` and `https:`.
   - Media: Content-Type validated against strict allowlists (`image/jpeg`, `image/png`, `audio/wav`, `audio/mp3`, `audio/flac`, `video/mp4`).

---

## 7. Upload Constraints, Memory Footprint, & File Safety

1. **Payload Size Limits:**
   - Images: Max **10 MB** per image.
   - Audio: Max **15 MB** per audio file (~5 minutes uncompressed PCM or ~15 minutes MP3).
   - Video: Max **50 MB** per video clip (~60 seconds at 1080p).
2. **Streaming & Temp File Management:**
   - Express uses body parsers with explicit `limit: '50mb'`.
   - Temporary video/audio files are created in OS temp directories with random UUID suffixes and immediately deleted in `finally` blocks upon inference completion.
3. **RAM & Disk Limits:**
   - Memory footprint under load: ~1.8 GB RAM (FastAPI with models loaded) + ~250 MB RAM (Node.js Express).
   - Fits comfortably on modest 4GB RAM cloud droplets or standard edge servers.

---

## 8. SQLite Persistence, WAL Mode, & Backup Strategy

1. **Database Location:** `data/vision_thamizha.db`
2. **Concurrency & Journaling:**
   - SQLite is configured with **Write-Ahead Logging (WAL)**:
     ```sql
     PRAGMA journal_mode = WAL;
     PRAGMA synchronous = NORMAL;
     PRAGMA foreign_keys = ON;
     ```
   - WAL mode allows simultaneous read operations during write transactions, preventing lock contention between user queries and background analysis logging.
3. **Backup Strategy:**
   - Nightly backup via SQLite online backup API or cron:
     ```bash
     sqlite3 data/vision_thamizha.db ".backup 'backups/vision_thamizha_$(date +%Y%m%d).db'"
     ```
   - Store rolling 14-day snapshots with automated cleanup.

---

## 9. Temporary Artifacts & Memory Cleanup

1. **Python In-Memory Processing:**
   - Audio and image bytes are decoded in memory (`io.BytesIO`) whenever possible to avoid unnecessary disk I/O.
2. **Automatic File Unlinking:**
   - Video container demuxing creates temporary `.mp4` and `.wav` scratch files which are guaranteed to be unlinked in `try...finally` constructs.
3. **PyTorch Tensor Cleanup:**
   - All inference routines run inside `torch.no_grad()` blocks to prevent computation graph accumulation.
   - Periodic garbage collection invocation (`gc.collect()`) handles PyTorch memory freeing on CPU/CUDA.

---

## 10. Hardware, Operating System, & Hardware Requirements

### Minimum Requirements (CPU-Only Mode)
- **CPU:** 4 vCPUs (x86_64 or ARM64)
- **RAM:** 4 GB RAM (8 GB recommended for concurrent multi-frame video extraction)
- **Disk Storage:** 10 GB free disk space (models: ~1.5 GB; EasyOCR: ~200 MB; OS + dependencies: ~3 GB)
- **Operating System:** Ubuntu 22.04 LTS / Debian 12 / Windows Server 2022

### Recommended Requirements (GPU-Accelerated Mode)
- **GPU:** NVIDIA T4 / RTX 3060 or higher with 8 GB+ VRAM
- **CUDA:** CUDA 12.1+ and cuDNN 8.9+
- **Inference Speedup:**
  - MuRIL: 180ms -> 25ms
  - Xception: 500ms -> 45ms
  - AASIST: 450ms -> 30ms
  - Whisper: 2.8s -> 350ms

---

## 11. Production Startup, Daemons, & Process Management

### Option A: PM2 Process Manager (`ecosystem.config.cjs`)
```javascript
module.exports = {
  apps: [
    {
      name: "vision-thamizha-gateway",
      script: "dist/server.cjs",
      env: {
        PORT: 3000,
        NODE_ENV: "production",
        ML_SERVICE_URL: "http://127.0.0.1:8000"
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: "500M"
    },
    {
      name: "vision-thamizha-ml",
      script: "uvicorn",
      args: "ml_service.app.main:app --host 127.0.0.1 --port 8000 --workers 1",
      interpreter: "python",
      autorestart: true,
      max_memory_restart: "2500M"
    }
  ]
};
```

### Option B: Systemd Units (Linux)
- Service 1: `/etc/systemd/system/vision-thamizha-ml.service`
- Service 2: `/etc/systemd/system/vision-thamizha-gateway.service` (Requires `vision-thamizha-ml.service`)

---

## 12. Health Check Endpoints & Monitoring Telemetry

1. **System Gateway Health:**
   - `GET /health` on Port 3000 -> `{ "status": "ok", "timestamp": "...", "database": "connected", "ml_microservice": "online" }`
2. **Deep Learning Microservice Health:**
   - `GET /health` on Port 8000 -> Detailed JSON containing status, device, version, and notes for `muril`, `ocr`, `xception`, `aasist`, and `whisper`.
3. **Model Catalog:**
   - `GET /api/ml/models` on Port 3000 -> Synchronized mirror for dashboard UI.
4. **Monitoring Telemetry:**
   - Error logging structured in JSON Lines.
   - Latency tracking across inference components.

