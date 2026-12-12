import os
import io
import cv2
import tempfile
import numpy as np
from PIL import Image
from typing import Optional, List, Dict, Any

from .xception_service import xception_service
from .asr_service import asr_service
from ..schemas import MediaVideoResponse, ModelStatusEnum


class VideoAnalysisService:
    def __init__(self):
        pass

    def extract_audio_bytes_from_video(self, video_path: str) -> Optional[bytes]:
        """
        Extracts raw mono audio bytes from video using PyAV.
        """
        try:
            import av
            container = av.open(video_path)
            audio_streams = [s for s in container.streams if s.type == 'audio']
            if not audio_streams:
                return None

            output_io = io.BytesIO()
            out_container = av.open(output_io, mode='w', format='wav')
            out_stream = out_container.add_stream('pcm_s16le', rate=16000)
            resampler = av.AudioResampler(format='s16', layout='mono', rate=16000)

            for frame in container.decode(audio_streams[0]):
                resampled_frames = resampler.resample(frame)
                for r_frame in resampled_frames:
                    for packet in out_stream.encode(r_frame):
                        out_container.mux(packet)

            for packet in out_stream.encode(None):
                out_container.mux(packet)
            out_container.close()

            output_io.seek(0)
            return output_io.read()
        except Exception as e:
            print(f"[VideoService] Audio extraction notice: {e}")
            return None

    def analyze_video(self, video_bytes: bytes) -> MediaVideoResponse:
        """
        Extracts keyframes and audio from video.
        Inspects each frame for faces and deepfake indicators via Xception.
        Transcribes speech audio via ASR.
        """
        with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
            tmp.write(video_bytes)
            tmp_path = tmp.name

        try:
            cap = cv2.VideoCapture(tmp_path)
            if not cap.isOpened():
                return MediaVideoResponse(
                    duration_seconds=0.0,
                    frames_analyzed=0,
                    faces_detected_total=0,
                    deepfake_status=ModelStatusEnum.FAILED.value,
                    is_deepfake_calibrated=False,
                    frame_results=[],
                    transcript=None,
                    explanation="Failed to decode video container."
                )

            fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
            duration = float(total_frames) / float(fps) if total_frames > 0 else 0.0

            # Sample 1 frame per second, up to 16 frames max
            sample_interval = max(1, int(fps))
            frame_idx = 0
            frames_analyzed = 0
            total_faces = 0
            frame_results: List[Dict[str, Any]] = []
            frame_manip_probs: List[float] = []

            is_loaded = xception_service.is_loaded

            while cap.isOpened() and frames_analyzed < 16:
                ret, frame = cap.read()
                if not ret:
                    break
                if frame_idx % sample_interval == 0:
                    frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                    face_boxes = xception_service.detect_faces(frame_rgb)
                    faces_in_frame = len(face_boxes)
                    total_faces += faces_in_frame
                    timestamp_sec = round(float(frame_idx) / float(fps), 2)

                    frame_peak_prob = 0.0
                    frame_verdict = "INCONCLUSIVE"

                    if is_loaded and faces_in_frame > 0:
                        frame_pil = Image.fromarray(frame_rgb)
                        img_w, img_h = frame_pil.size
                        face_scores = []
                        for (x, y, w, h) in face_boxes:
                            pad_w = int(w * 0.15)
                            pad_h = int(h * 0.15)
                            x0 = max(0, x - pad_w)
                            y0 = max(0, y - pad_h)
                            x1 = min(img_w, x + w + pad_w)
                            y1 = min(img_h, y + h + pad_h)
                            crop = frame_pil.crop((x0, y0, x1, y1))
                            try:
                                fake_prob, _ = xception_service.evaluate_face_crop(crop)
                                face_scores.append(fake_prob)
                            except Exception as e:
                                print(f"[VideoService] Face crop error: {e}")

                        if face_scores:
                            frame_peak_prob = max(face_scores)
                            frame_manip_probs.append(frame_peak_prob)
                            frame_verdict = (
                                "POSSIBLE_MANIPULATION_DETECTED"
                                if frame_peak_prob > 0.50
                                else "NO_CLEAR_MANIPULATION_DETECTED"
                            )

                    frame_results.append({
                        "frame_index": frame_idx,
                        "timestamp_seconds": timestamp_sec,
                        "faces_detected": faces_in_frame,
                        "face_boxes": face_boxes,
                        "manipulation_probability": round(frame_peak_prob, 4) if faces_in_frame > 0 else None,
                        "verdict": frame_verdict
                    })
                    frames_analyzed += 1
                frame_idx += 1

            cap.release()

            # Audio extraction and transcription
            transcript_text = None
            audio_bytes = self.extract_audio_bytes_from_video(tmp_path)
            if audio_bytes and len(audio_bytes) > 1000:
                asr_res = asr_service.transcribe(audio_bytes)
                if asr_res.transcript:
                    transcript_text = asr_res.transcript

            # Deepfake status aggregation
            if not is_loaded:
                explanation = (
                    f"Analyzed {frames_analyzed} frames across {duration:.1f}s. "
                    f"Found {total_faces} face occurrence(s). "
                    "Facial manipulation detector checkpoint (models/xception_deepfake.pth) is missing. "
                    "Status: MODEL_NOT_READY."
                )
                return MediaVideoResponse(
                    duration_seconds=round(duration, 2),
                    frames_analyzed=frames_analyzed,
                    faces_detected_total=total_faces,
                    deepfake_status=ModelStatusEnum.MODEL_NOT_READY.value,
                    is_deepfake_calibrated=False,
                    frame_results=frame_results,
                    transcript=transcript_text,
                    explanation=explanation
                )

            if total_faces == 0:
                return MediaVideoResponse(
                    duration_seconds=round(duration, 2),
                    frames_analyzed=frames_analyzed,
                    faces_detected_total=0,
                    deepfake_status=ModelStatusEnum.INCONCLUSIVE.value,
                    is_deepfake_calibrated=False,
                    frame_results=frame_results,
                    transcript=transcript_text,
                    explanation=f"Analyzed {frames_analyzed} keyframes across {duration:.1f}s. No human faces detected in any frame. Verdict: INCONCLUSIVE."
                )

            # Aggregate multi-frame metrics
            mean_prob = float(np.mean(frame_manip_probs)) if frame_manip_probs else 0.0
            peak_prob = float(np.max(frame_manip_probs)) if frame_manip_probs else 0.0
            flagged_frames = sum(1 for p in frame_manip_probs if p > 0.50)
            flagged_ratio = flagged_frames / max(1, len(frame_manip_probs))

            # Aggregation logic:
            is_manipulated = (peak_prob > 0.65) or (flagged_ratio >= 0.25)
            aggregate_status = (
                "POSSIBLE_MANIPULATION_DETECTED"
                if is_manipulated
                else "NO_CLEAR_MANIPULATION_DETECTED"
            )

            explanation = (
                f"Multi-frame analysis: {frames_analyzed} keyframes analyzed ({duration:.1f}s), "
                f"{total_faces} faces evaluated. Peak frame manipulation probability: {peak_prob:.2%}, "
                f"average: {mean_prob:.2%}. {flagged_frames}/{len(frame_manip_probs)} frames flagged. "
                f"Aggregate verdict: {aggregate_status} (EXPERIMENTAL). "
                "Note: Model is trained on StyleGAN/FFHQ crops; cross-generator transfer on compressed video is uncalibrated."
            )

            return MediaVideoResponse(
                duration_seconds=round(duration, 2),
                frames_analyzed=frames_analyzed,
                faces_detected_total=total_faces,
                deepfake_status=aggregate_status,
                is_deepfake_calibrated=False,
                frame_results=frame_results,
                transcript=transcript_text,
                explanation=explanation
            )
        finally:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except Exception:
                    pass


video_service = VideoAnalysisService()
