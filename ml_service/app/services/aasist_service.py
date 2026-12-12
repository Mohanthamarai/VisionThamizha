import os
import io
import torch
import torch.nn as nn
import numpy as np
import soundfile as sf
import scipy.signal
from typing import Tuple, Optional

from ..config import DEVICE, AASIST_WEIGHTS_PATH
from ..schemas import MediaAudioResponse, ModelStatusEnum
from ..model_registry import registry
from ..models.aasist_net import AASIST


class AASISTService:
    def __init__(self):
        self.device = DEVICE
        self.model: Optional[AASIST] = None
        self.is_loaded = False
        self.is_calibrated = False
        self.target_sr = 16000
        self.target_samples = 64600  # ~4.0375 seconds at 16kHz
        self.load_model()

    def load_model(self):
        try:
            if os.path.exists(AASIST_WEIGHTS_PATH):
                print(f"[AASIST] Loading calibrated weights from {AASIST_WEIGHTS_PATH}...")
                d_args = {
                    "architecture": "AASIST",
                    "nb_samp": 64600,
                    "first_conv": 128,
                    "filts": [70, [1, 32], [32, 32], [32, 64], [64, 64]],
                    "gat_dims": [64, 32],
                    "pool_ratios": [0.5, 0.7, 0.5, 0.5],
                    "temperatures": [2.0, 2.0, 100.0, 100.0]
                }
                model = AASIST(d_args).to(self.device)
                state_dict = torch.load(AASIST_WEIGHTS_PATH, map_location=self.device, weights_only=False)
                # Handle possible wrapper keys
                if "state_dict" in state_dict:
                    state_dict = state_dict["state_dict"]
                
                model.load_state_dict(state_dict, strict=True)
                model.eval()
                self.model = model
                self.is_loaded = True
                self.is_calibrated = False  # EXPERIMENTAL: Domain-specific to ASVspoof 2019 LA benchmark
                registry.update_status(
                    "aasist",
                    ModelStatusEnum.EXPERIMENTAL,
                    f"AASIST spectro-temporal graph attention network loaded on {self.device}. Trained on ASVspoof 2019 LA. EXPERIMENTAL: Not calibrated for out-of-domain historical audio or diverse acoustic channels.",
                    calibrated=False
                )
                print("[AASIST] Calibrated weights loaded successfully (strict match, EXPERIMENTAL).")
            else:
                print(f"[AASIST] Calibrated weights not found at {AASIST_WEIGHTS_PATH}.")
                self.model = None
                self.is_loaded = False
                self.is_calibrated = False
                registry.update_status(
                    "aasist",
                    ModelStatusEnum.MODEL_NOT_READY,
                    "AASIST checkpoint (aasist.pth) missing. Audio anti-spoofing requires calibrated weights.",
                    calibrated=False
                )
        except Exception as e:
            print(f"[AASIST] Initialization error: {e}")
            self.model = None
            self.is_loaded = False
            self.is_calibrated = False
            registry.update_status("aasist", ModelStatusEnum.FAILED, str(e))

    def preprocess_audio(self, audio_bytes: bytes) -> Tuple[np.ndarray, int, float]:
        """
        Reads audio bytes, converts to mono 16kHz float32.
        Returns: (waveform_mono_16k, sample_rate, original_duration_seconds)
        """
        data, sr = sf.read(io.BytesIO(audio_bytes), dtype='float32')
        if len(data.shape) > 1:
            data = np.mean(data, axis=1)

        duration = float(len(data)) / float(sr)

        # Resample to 16kHz if necessary
        if sr != self.target_sr and len(data) > 0:
            num_resampled = int(len(data) * self.target_sr / sr)
            data = scipy.signal.resample(data, num_resampled).astype(np.float32)
            sr = self.target_sr

        return data, sr, duration

    def evaluate_waveform(self, waveform: np.ndarray) -> Tuple[float, float, float]:
        """
        Evaluates a 16kHz mono waveform.
        Returns (spoof_prob, bonafide_prob, cm_score)
        AASIST output convention:
          output[:, 0] = SPOOF logit
          output[:, 1] = BONA_FIDE logit
        """
        if self.model is None or not self.is_loaded:
            raise RuntimeError("AASIST model is not loaded.")

        # Clova AI AASIST standard: repeat waveform to reach target_samples, avoiding zero-boundary discontinuity
        if len(waveform) < self.target_samples:
            repeats = int(self.target_samples / len(waveform)) + 1
            padded = np.tile(waveform, repeats)[:self.target_samples]
            wav_tensor = torch.from_numpy(padded).unsqueeze(0).to(self.device)
        else:
            wav_tensor = torch.from_numpy(waveform[:self.target_samples]).unsqueeze(0).to(self.device)

        with torch.no_grad():
            _, logits = self.model(wav_tensor)
            probs = torch.softmax(logits, dim=-1).squeeze(0).tolist()
            # logits: [spoof, bonafide]
            spoof_prob = float(probs[0])
            bonafide_prob = float(probs[1])
            cm_score = float(logits[0, 1] - logits[0, 0])

        return spoof_prob, bonafide_prob, cm_score

    def detect_acoustic_channel_anomaly(self, waveform: np.ndarray, sr: int = 16000) -> Tuple[bool, str]:
        """
        Detects if audio exhibits severe analog channel limitation, telephone bandpass (<3.5kHz),
        or high noise floor that triggers out-of-domain false positives on SincNet filters.
        """
        if len(waveform) < sr * 0.3:
            return False, ""
        n_fft = 2048
        freqs = np.fft.rfftfreq(n_fft, d=1.0 / sr)
        chunk_size = n_fft
        n_chunks = min(10, len(waveform) // chunk_size)
        if n_chunks == 0:
            return False, ""
        powers = []
        for i in range(n_chunks):
            chunk = waveform[i * chunk_size : (i + 1) * chunk_size]
            windowed = chunk * np.hanning(len(chunk))
            fft_vals = np.abs(np.fft.rfft(windowed, n=n_fft)) ** 2
            powers.append(fft_vals)
        mean_power = np.mean(powers, axis=0)
        total_energy = float(np.sum(mean_power)) + 1e-10

        # High frequency energy (>4000 Hz)
        high_freq_mask = freqs > 4000
        high_freq_energy = float(np.sum(mean_power[high_freq_mask]))
        high_freq_ratio = high_freq_energy / total_energy

        # Extreme high-frequency roll-off (< 3.0% of total energy above 4kHz)
        # indicates historical broadcast, tape, or telephone bandpass (300Hz-3400Hz).
        if high_freq_ratio < 0.030:
            return True, f"Bandlimited acoustic channel detected (High-frequency ratio: {high_freq_ratio:.2%}). Channel mismatch with ASVspoof 2019 SincNet."

        return False, ""

    def analyze_audio(self, audio_bytes: bytes, transcript: Optional[str] = None) -> MediaAudioResponse:
        """
        Processes audio file for synthetic voice / spoofing indicators.
        Strictly returns MODEL_NOT_READY if weights are absent.
        """
        try:
            waveform, sr, duration = self.preprocess_audio(audio_bytes)
        except Exception as e:
            return MediaAudioResponse(
                duration_seconds=0.0,
                sample_rate=0,
                spoof_status=ModelStatusEnum.FAILED.value,
                is_spoof_calibrated=False,
                spoof_probability=None,
                prediction=None,
                transcript=transcript,
                explanation=f"Audio format decoding error: {str(e)}"
            )

        if not self.is_loaded or self.model is None:
            explanation = (
                f"Audio sample received ({duration:.1f}s, {sr} Hz). "
                "AASIST raw waveform classifier checkpoint (models/aasist.pth) is missing. "
                "Per system integrity constraints, uncheckpointed models cannot generate synthetic voice scores. "
                "Status: MODEL_NOT_READY."
            )
            return MediaAudioResponse(
                duration_seconds=round(duration, 2),
                sample_rate=sr,
                spoof_status=ModelStatusEnum.MODEL_NOT_READY.value,
                is_spoof_calibrated=False,
                spoof_probability=None,
                prediction=None,
                transcript=transcript,
                explanation=explanation
            )

        if len(waveform) < 1600:  # < 0.1s
            return MediaAudioResponse(
                duration_seconds=round(duration, 2),
                sample_rate=sr,
                spoof_status=ModelStatusEnum.INCONCLUSIVE.value,
                is_spoof_calibrated=False,
                spoof_probability=None,
                prediction="INCONCLUSIVE",
                transcript=transcript,
                explanation="Audio duration too short (< 0.1s) for reliable AASIST spectro-temporal feature extraction."
            )

        try:
            spoof_prob, bonafide_prob, cm_score = self.evaluate_waveform(waveform)
        except Exception as e:
            return MediaAudioResponse(
                duration_seconds=round(duration, 2),
                sample_rate=sr,
                spoof_status=ModelStatusEnum.FAILED.value,
                is_spoof_calibrated=False,
                spoof_probability=None,
                prediction=None,
                transcript=transcript,
                explanation=f"AASIST inference failed: {str(e)}"
            )

        is_channel_anomaly, channel_desc = self.detect_acoustic_channel_anomaly(waveform, sr)

        # Ambiguous CM score or acoustic channel mismatch guardrail
        # AASIST cm_score = logits[bonafide] - logits[spoof]
        # Strong synthetic spoofing has cm_score < -4.0 (e.g. -8 to -12) and full bandwidth.
        # Historical noise/analog audio yields cm_score in the ambiguous band (-4.5 to 0.0) or triggers bandpass cutoff.
        if is_channel_anomaly and cm_score >= -4.5:
            spoof_status = ModelStatusEnum.INCONCLUSIVE.value
            prediction = "INCONCLUSIVE"
            explanation = (
                f"AASIST analysis: INCONCLUSIVE (CM score: {cm_score:.2f}). "
                f"{channel_desc} "
                "Historical analog noise, vinyl hiss, or telephone bandwidth creates spectral characteristics "
                "that mimic vocoder artifacts on uncalibrated models. Declaring spoof would be a false positive. Verdict: INCONCLUSIVE."
            )
            prob_to_report = None
        elif -2.5 <= cm_score <= 0.0:
            spoof_status = ModelStatusEnum.INCONCLUSIVE.value
            prediction = "INCONCLUSIVE"
            explanation = (
                f"AASIST analysis: INCONCLUSIVE (CM score: {cm_score:.2f}, Spoof probability: {spoof_prob:.2%}). "
                "Score falls within ambiguous decision band. Model is EXPERIMENTAL (ASVspoof 2019 LA benchmark). Verdict: INCONCLUSIVE."
            )
            prob_to_report = round(spoof_prob, 4)
        else:
            is_spoof = spoof_prob >= 0.50
            prediction = "SPOOF_DETECTED" if is_spoof else "BONA_FIDE"
            spoof_status = "SPOOF_DETECTED" if is_spoof else "BONA_FIDE"
            explanation = (
                f"AASIST analysis: {prediction} (Spoof probability: {spoof_prob:.2%}, CM score: {cm_score:.2f}). "
                "EXPERIMENTAL: Trained on ASVspoof 2019 LA benchmark. Advisory signal only."
            )
            prob_to_report = round(spoof_prob, 4)

        return MediaAudioResponse(
            duration_seconds=round(duration, 2),
            sample_rate=sr,
            spoof_status=spoof_status,
            is_spoof_calibrated=False,
            spoof_probability=prob_to_report,
            prediction=prediction,
            transcript=transcript,
            explanation=explanation
        )


aasist_service = AASISTService()
