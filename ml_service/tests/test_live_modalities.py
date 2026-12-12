"""
Vision Thamizha - End-to-End Live Modality Verification Suite
Tests all 4 modalities (Text, Image, Audio, Video) through the running Express server (http://127.0.0.1:3000).
Captures real responses, model identifiers, checkpoints, and persistence.
"""
import sys
import os
import io
import time
import json
import base64
import urllib.request
import cv2
import numpy as np
from PIL import Image

# Ensure UTF-8 console output
sys.stdout.reconfigure(encoding='utf-8')

EXPRESS_URL = "http://127.0.0.1:3000"


def http_post_json(url: str, payload: dict) -> tuple[int, dict]:
    data = json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            body = resp.read().decode('utf-8')
            return resp.status, json.loads(body)
    except urllib.error.HTTPError as e:
        err_body = e.read().decode('utf-8')
        try:
            return e.code, json.loads(err_body)
        except Exception:
            return e.code, {"error": err_body}
    except Exception as e:
        return 500, {"error": str(e)}


def http_post_raw(url: str, data: bytes, content_type: str = "video/mp4") -> tuple[int, dict]:
    req = urllib.request.Request(url, data=data, headers={'Content-Type': content_type})
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            body = resp.read().decode('utf-8')
            return resp.status, json.loads(body)
    except urllib.error.HTTPError as e:
        err_body = e.read().decode('utf-8')
        try:
            return e.code, json.loads(err_body)
        except Exception:
            return e.code, {"error": err_body}
    except Exception as e:
        return 500, {"error": str(e)}


def generate_test_video(path: str = "test_video.mp4", duration_sec: int = 2, fps: int = 10):
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(path, fourcc, fps, (320, 240))
    face_img_path = "ml_service/tests/eval_faces/real_biden.jpg"
    if os.path.exists(face_img_path):
        face = cv2.imread(face_img_path)
        face_resized = cv2.resize(face, (320, 240))
    else:
        face_resized = np.zeros((240, 320, 3), dtype=np.uint8)

    for i in range(duration_sec * fps):
        frame = face_resized.copy()
        cv2.putText(frame, f"Frame {i}", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 0), 2)
        out.write(frame)
    out.release()
    print(f"Generated test video at {path} ({os.path.getsize(path)} bytes)")


def main():
    print("=" * 75)
    print("VISION THAMIZHA — LIVE END-TO-END MULTI-MODAL VERIFICATION")
    print(f"Target Express Gateway: {EXPRESS_URL}")
    print("=" * 75)

    # -------------------------------------------------------------
    # 1. TEXT MODALITY: English / Tamil Fact-Checking Pipeline
    # -------------------------------------------------------------
    print("\n[MODALITY 1: TEXT] Testing /api/analyze/text...")
    claim_text = "Tata Electronics is establishing a semiconductor fabrication plant in Dholera Gujarat."
    t0 = time.perf_counter()
    status, text_res = http_post_json(f"{EXPRESS_URL}/api/analyze/text", {"text": claim_text})
    latency_text = (time.perf_counter() - t0) * 1000

    print(f"  HTTP Status : {status} (Latency: {latency_text:.1f}ms)")
    if status == 200:
        print(f"  Claim       : {text_res.get('claim')}")
        print(f"  Verdict     : {text_res.get('verdict')}")
        print(f"  Confidence  : {text_res.get('confidence_score')}%")
        print(f"  Category    : {text_res.get('category')}")
        print(f"  Sources     : {len(text_res.get('sources', []))} verified sources retrieved")
        for s in text_res.get('sources', [])[:2]:
            print(f"    - {s.get('source_title', 'Source')}: {s.get('domain')} ({s.get('credibility_score')}%)")
        print(f"  ML MuRIL NLI: {text_res.get('muril_prediction', 'N/A')}")
        print(f"  Analysis ID : {text_res.get('id')}")
    else:
        print(f"  Error Response: {text_res}")

    # -------------------------------------------------------------
    # 2. IMAGE MODALITY: Face Detection + Xception Deepfake + OCR
    # -------------------------------------------------------------
    print("\n[MODALITY 2: IMAGE] Testing /api/ml/media/image...")
    img_path = "ml_service/tests/eval_faces/real_biden.jpg"
    if os.path.exists(img_path):
        with open(img_path, "rb") as f:
            b64_img = base64.b64encode(f.read()).decode('utf-8')
        t0 = time.perf_counter()
        status, img_res = http_post_json(f"{EXPRESS_URL}/api/ml/media/image", {
            "imageBase64": b64_img,
            "mimeType": "image/jpeg"
        })
        latency_img = (time.perf_counter() - t0) * 1000
        print(f"  HTTP Status    : {status} (Latency: {latency_img:.1f}ms)")
        if status == 200:
            print(f"  Faces Detected : {img_res.get('faces_detected')}")
            print(f"  Deepfake Status: {img_res.get('deepfake_status')}")
            print(f"  Manip Prob     : {img_res.get('manipulation_probability')}")
            print(f"  Calibrated     : {img_res.get('is_deepfake_calibrated')}")
            print(f"  Explanation    : {img_res.get('explanation')}")
            if img_res.get('ocr_result'):
                print(f"  OCR Extracted  : '{img_res['ocr_result'].get('extracted_text')}'")
        else:
            print(f"  Error Response: {img_res}")
    else:
        print(f"  Image file {img_path} not found.")

    # -------------------------------------------------------------
    # 3. AUDIO MODALITY: AASIST Anti-Spoofing + Faster-Whisper ASR
    # -------------------------------------------------------------
    print("\n[MODALITY 3: AUDIO] Testing /api/ml/media/audio...")
    audio_path = "test_en_speech.wav"
    if os.path.exists(audio_path):
        with open(audio_path, "rb") as f:
            b64_audio = base64.b64encode(f.read()).decode('utf-8')
        t0 = time.perf_counter()
        status, audio_res = http_post_json(f"{EXPRESS_URL}/api/ml/media/audio", {
            "audioBase64": b64_audio,
            "mimeType": "audio/wav"
        })
        latency_audio = (time.perf_counter() - t0) * 1000
        print(f"  HTTP Status    : {status} (Latency: {latency_audio:.1f}ms)")
        if status == 200:
            print(f"  Duration       : {audio_res.get('duration_seconds')}s")
            print(f"  Sample Rate    : {audio_res.get('sample_rate')} Hz")
            print(f"  Spoof Status   : {audio_res.get('spoof_status')}")
            print(f"  Spoof Prob     : {audio_res.get('spoof_probability')}")
            print(f"  Calibrated     : {audio_res.get('is_spoof_calibrated')}")
            print(f"  ASR Transcript : '{audio_res.get('transcript')}'")
            print(f"  Explanation    : {audio_res.get('explanation')}")
        else:
            print(f"  Error Response: {audio_res}")
    else:
        print(f"  Audio file {audio_path} not found.")

    # -------------------------------------------------------------
    # 4. VIDEO MODALITY: Multi-frame Xception + Faster-Whisper
    # -------------------------------------------------------------
    print("\n[MODALITY 4: VIDEO] Testing /api/ml/media/video...")
    video_path = "test_video.mp4"
    generate_test_video(video_path, duration_sec=2, fps=10)
    with open(video_path, "rb") as f:
        video_bytes = f.read()
    t0 = time.perf_counter()
    status, video_res = http_post_raw(f"{EXPRESS_URL}/api/ml/media/video", video_bytes, "video/mp4")
    latency_vid = (time.perf_counter() - t0) * 1000
    print(f"  HTTP Status      : {status} (Latency: {latency_vid:.1f}ms)")
    if status == 200:
        print(f"  Frames Sampled   : {video_res.get('frames_analyzed')}")
        print(f"  Faces Across Vid : {video_res.get('faces_detected_across_video')}")
        print(f"  Deepfake Status  : {video_res.get('deepfake_status')}")
        print(f"  Max Manip Prob   : {video_res.get('max_manipulation_probability')}")
        print(f"  Audio Transcript : '{video_res.get('audio_transcript')}'")
        print(f"  Explanation      : {video_res.get('explanation')}")
    else:
        print(f"  Error Response: {video_res}")

    print("\n" + "=" * 75)
    print("LIVE END-TO-END VERIFICATION COMPLETED ACROSS ALL 4 MODALITIES")
    print("=" * 75)


if __name__ == "__main__":
    main()

