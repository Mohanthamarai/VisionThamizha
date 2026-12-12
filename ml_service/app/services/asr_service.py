import os
import io
import tempfile
import numpy as np
import soundfile as sf
from typing import Optional
from pathlib import Path
from ..config import DEVICE, WHISPER_MODEL_SIZE
from ..schemas import ASRResponse, ASRSegment, ModelStatusEnum
from ..model_registry import registry

class ASRService:
    def __init__(self):
        self.device = DEVICE
        self.compute_type = "float16" if self.device.startswith("cuda") else "int8"
        self.model_size = WHISPER_MODEL_SIZE
        self.model = None
        self.is_loaded = False
        registry.update_status(
            "whisper",
            ModelStatusEnum.READY,
            f"faster-whisper ({self.model_size}) registered for Tamil + English"
        )

    def _ensure_model(self) -> bool:
        if self.model is not None:
            return True

        try:
            from faster_whisper import WhisperModel
            device_str = "cuda" if self.device.startswith("cuda") else "cpu"
            print(f"[ASR] Loading faster-whisper ({self.model_size}) on {device_str} ({self.compute_type})...")
            self.model = WhisperModel(
                self.model_size,
                device=device_str,
                compute_type=self.compute_type
            )
            self.is_loaded = True
            registry.update_status(
                "whisper",
                ModelStatusEnum.READY,
                f"faster-whisper ({self.model_size}) loaded on {device_str} ({self.compute_type})"
            )
            return True
        except Exception as e:
            print(f"[ASR] Model loading error: {e}")
            registry.update_status("whisper", ModelStatusEnum.MODEL_NOT_READY, str(e))
            return False

    def transcribe(self, audio_bytes: bytes, language: Optional[str] = None) -> ASRResponse:
        """
        Transcribes speech audio bytes into text with timestamps and language detection.
        Supports Tamil ('ta') and English ('en') natively.
        Uses in-memory float32 waveform to avoid pyav container version incompatibilities.
        """
        if not self._ensure_model():
            return ASRResponse(
                transcript="",
                language="unknown",
                language_probability=0.0,
                duration_seconds=0.0,
                segments=[]
            )

        # Decode audio bytes into mono 16kHz float32 numpy array
        try:
            waveform, sr = sf.read(io.BytesIO(audio_bytes), dtype='float32')
            if len(waveform.shape) > 1:
                waveform = np.mean(waveform, axis=1)
            if sr != 16000:
                import scipy.signal
                num_samples = int(len(waveform) * 16000 / sr)
                waveform = scipy.signal.resample(waveform, num_samples).astype(np.float32)
            input_audio = waveform
        except Exception as decode_err:
            print(f"[ASR] Soundfile decoding error ({decode_err}), writing temp file...")
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                tmp.write(audio_bytes)
                input_audio = tmp.name

        try:
            segments_gen, info = self.model.transcribe(
                input_audio,
                beam_size=5,
                language=language if language else None,
                task="transcribe"
            )

            segments = []
            transcript_parts = []
            for seg in segments_gen:
                clean_seg_text = seg.text.strip()
                if clean_seg_text:
                    transcript_parts.append(clean_seg_text)
                    segments.append(ASRSegment(
                        id=seg.id,
                        start=round(seg.start, 2),
                        end=round(seg.end, 2),
                        text=clean_seg_text
                    ))

            full_transcript = " ".join(transcript_parts)
            detected_lang = info.language if info else "unknown"
            lang_prob = round(info.language_probability, 4) if info else 0.0
            duration = round(info.duration, 2) if info else 0.0

            return ASRResponse(
                transcript=full_transcript,
                language=detected_lang,
                language_probability=lang_prob,
                duration_seconds=duration,
                segments=segments
            )
        except Exception as trans_err:
            print(f"[ASR] Transcription warning: {trans_err}")
            return ASRResponse(
                transcript="",
                language="unknown",
                language_probability=0.0,
                duration_seconds=0.0,
                segments=[]
            )
        finally:
            if isinstance(input_audio, str) and os.path.exists(input_audio):
                try:
                    os.remove(input_audio)
                except Exception:
                    pass

asr_service = ASRService()

