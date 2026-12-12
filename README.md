# VisionThamizha

Bilingual Tamil & English AI fact-checking and multimodal media verification platform powered by Gemini Search Grounding, React, Express, SQLite, and FastAPI ML services.

## Run Locally

### 1. Node.js Gateway & React Frontend (`Port 3000`)
**Prerequisites:** Node.js (v22+ for `node:sqlite`)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set your `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```

### 2. Python FastAPI ML Microservice (`Port 8000`)
**Prerequisites:** Python 3.10+

1. Install Python dependencies:
   ```bash
   pip install -r ml_service/requirements.txt
   ```
2. Start the ML microservice:
   ```bash
   uvicorn ml_service.app.main:app --host 127.0.0.1 --port 8000
   ```
