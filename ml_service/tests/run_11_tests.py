"""
Vision Thamizha - Full 11 Live Modality Verification Tests
Executes the exact 11 requested real inference cases and captures full results.
"""
import sys
import os
import io
import time
import json
import base64
import urllib.request
import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8')

EXPRESS_URL = "http://127.0.0.1:3000"
FASTAPI_URL = "http://127.0.0.1:8000"

def http_post_json(url: str, payload: dict) -> tuple[int, dict]:
    data = json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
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
        with urllib.request.urlopen(req, timeout=90) as resp:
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

def run_all_11():
    print("=" * 80)
    print("VISION THAMIZHA — SYSTEM-WIDE VERIFICATION ACROSS 11 TEST CASES")
    print("=" * 80)

    results = {}

    # Case 1: English Claim
    print("\n--- [CASE 1] English Claim ---")
    en_claim = "Tata Electronics is setting up a semiconductor fab in Dholera Gujarat."
    t0 = time.perf_counter()
    status, res1 = http_post_json(f"{EXPRESS_URL}/api/analyze/text", {"text": en_claim})
    lat1 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Latency: {lat1:.1f}ms")
    print(f"Claim Assessment : {res1.get('claim_assessment')}")
    print(f"Confidence       : {res1.get('confidence')}% ({res1.get('confidence_label')})")
    print(f"MuRIL Applied    : {res1.get('muril_applied')} (Status: {res1.get('muril_model_status')})")
    print(f"Evidence Count   : {len(res1.get('evidence', []))}")
    for ev in res1.get('evidence', [])[:2]:
        print(f"  - Source: {ev.get('source')} | Title: {ev.get('title')[:60]}... | Rel: {ev.get('relationship')} | MuRIL: {ev.get('muril_label')}")
    results["case_1_english_claim"] = {
        "claim": en_claim, "assessment": res1.get('claim_assessment'), "confidence": res1.get('confidence'),
        "muril_applied": res1.get('muril_applied'), "muril_status": res1.get('muril_model_status'),
        "evidence_count": len(res1.get('evidence', [])), "latency_ms": lat1
    }

    # Case 2: Tamil Claim
    print("\n--- [CASE 2] Tamil Claim ---")
    ta_claim = "அரசு ஊழியர்களுக்கு அகவிலைப்படி 4% உயர்த்தப்பட்டுள்ளது."
    t0 = time.perf_counter()
    status, res2 = http_post_json(f"{EXPRESS_URL}/api/analyze/text", {"text": ta_claim})
    lat2 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Latency: {lat2:.1f}ms")
    print(f"Claim Assessment : {res2.get('claim_assessment')}")
    print(f"Confidence       : {res2.get('confidence')}% ({res2.get('confidence_label')})")
    print(f"MuRIL Applied    : {res2.get('muril_applied')} (Status: {res2.get('muril_model_status')})")
    print(f"Evidence Count   : {len(res2.get('evidence', []))}")
    for ev in res2.get('evidence', [])[:2]:
        print(f"  - Source: {ev.get('source')} | Title: {ev.get('title')[:60]}... | Rel: {ev.get('relationship')} | MuRIL: {ev.get('muril_label')}")
    results["case_2_tamil_claim"] = {
        "claim": ta_claim, "assessment": res2.get('claim_assessment'), "confidence": res2.get('confidence'),
        "muril_applied": res2.get('muril_applied'), "muril_status": res2.get('muril_model_status'),
        "evidence_count": len(res2.get('evidence', [])), "latency_ms": lat2
    }

    # Case 3: English Image OCR
    print("\n--- [CASE 3] English Image OCR ---")
    from PIL import ImageDraw, ImageFont
    font_path = "C:/Windows/Fonts/arial.ttf"
    img3 = Image.new('RGB', (450, 100), color=(255, 255, 255))
    d3 = ImageDraw.Draw(img3)
    f3 = ImageFont.truetype(font_path, 28) if os.path.exists(font_path) else None
    d3.text((20, 30), "VISION THAMIZHA FACT CHECK", fill=(0, 0, 0), font=f3)
    buf3 = io.BytesIO()
    img3.save(buf3, format="PNG")
    b64_3 = base64.b64encode(buf3.getvalue()).decode('utf-8')

    t0 = time.perf_counter()
    status, res3 = http_post_json(f"{EXPRESS_URL}/api/ml/ocr", {"imageBase64": b64_3, "mimeType": "image/png"})
    lat3 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Extracted: '{res3.get('extracted_text')}' | Conf: {res3.get('average_confidence')} | Lang: {res3.get('languages_detected')} | Latency: {lat3:.1f}ms")
    results["case_3_english_ocr"] = {
        "reference": "VISION THAMIZHA FACT CHECK", "extracted": res3.get('extracted_text'),
        "confidence": res3.get('average_confidence'), "languages": res3.get('languages_detected'), "latency_ms": lat3
    }

    # Case 4: Tamil Image OCR
    print("\n--- [CASE 4] Tamil Image OCR ---")
    ta_font_path = "C:/Windows/Fonts/Nirmala.ttc"
    img4 = Image.new('RGB', (450, 100), color=(255, 255, 255))
    d4 = ImageDraw.Draw(img4)
    f4 = ImageFont.truetype(ta_font_path, 28) if os.path.exists(ta_font_path) else None
    d4.text((20, 30), "செய்தி உண்மை சரிபார்ப்பு", fill=(0, 0, 0), font=f4)
    buf4 = io.BytesIO()
    img4.save(buf4, format="PNG")
    b64_4 = base64.b64encode(buf4.getvalue()).decode('utf-8')

    t0 = time.perf_counter()
    status, res4 = http_post_json(f"{EXPRESS_URL}/api/ml/ocr", {"imageBase64": b64_4, "mimeType": "image/png"})
    lat4 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Extracted: '{res4.get('extracted_text')}' | Conf: {res4.get('average_confidence')} | Lang: {res4.get('languages_detected')} | Latency: {lat4:.1f}ms")
    results["case_4_tamil_ocr"] = {
        "reference": "செய்தி உண்மை சரிபார்ப்பு", "extracted": res4.get('extracted_text'),
        "confidence": res4.get('average_confidence'), "languages": res4.get('languages_detected'), "latency_ms": lat4
    }

    # Case 5: English Speech Transcription
    print("\n--- [CASE 5] English Speech Transcription ---")
    with open("real_human_speech.flac", "rb") as f:
        b64_5 = base64.b64encode(f.read()).decode('utf-8')
    t0 = time.perf_counter()
    status, res5 = http_post_json(f"{EXPRESS_URL}/api/ml/asr", {"audioBase64": b64_5, "mimeType": "audio/flac", "language": "en"})
    lat5 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Transcript: '{res5.get('transcript')}' | Lang: {res5.get('language')} ({res5.get('language_probability')}) | Latency: {lat5:.1f}ms")
    results["case_5_english_speech_asr"] = {
        "transcript": res5.get('transcript'), "language": res5.get('language'),
        "probability": res5.get('language_probability'), "latency_ms": lat5
    }

    # Case 6: Tamil Speech Transcription
    print("\n--- [CASE 6] Tamil Speech Transcription ---")
    with open("test_ta_tts.mp3", "rb") as f:
        b64_6 = base64.b64encode(f.read()).decode('utf-8')
    t0 = time.perf_counter()
    status, res6 = http_post_json(f"{EXPRESS_URL}/api/ml/asr", {"audioBase64": b64_6, "mimeType": "audio/mp3", "language": "ta"})
    lat6 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Transcript: '{res6.get('transcript')}' | Lang: {res6.get('language')} ({res6.get('language_probability')}) | Latency: {lat6:.1f}ms")
    results["case_6_tamil_speech_asr"] = {
        "transcript": res6.get('transcript'), "language": res6.get('language'),
        "probability": res6.get('language_probability'), "latency_ms": lat6
    }

    # Case 7: Genuine Face
    print("\n--- [CASE 7] Genuine Face ---")
    with open("ml_service/tests/eval_faces/real_biden.jpg", "rb") as f:
        b64_7 = base64.b64encode(f.read()).decode('utf-8')
    t0 = time.perf_counter()
    status, res7 = http_post_json(f"{EXPRESS_URL}/api/ml/media/image", {"imageBase64": b64_7, "mimeType": "image/jpeg"})
    lat7 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Faces: {res7.get('faces_detected')} | Manip Prob: {res7.get('manipulation_probability')} | Deepfake Status: {res7.get('deepfake_status')} | Calibrated: {res7.get('is_deepfake_calibrated')} | Latency: {lat7:.1f}ms")
    results["case_7_genuine_face"] = {
        "faces_detected": res7.get('faces_detected'), "manipulation_probability": res7.get('manipulation_probability'),
        "deepfake_status": res7.get('deepfake_status'), "is_calibrated": res7.get('is_deepfake_calibrated'), "latency_ms": lat7
    }

    # Case 8: Manipulated Face
    print("\n--- [CASE 8] Manipulated Face ---")
    with open("ml_service/tests/eval_faces/fake_ff_deepfakes.png", "rb") as f:
        b64_8 = base64.b64encode(f.read()).decode('utf-8')
    t0 = time.perf_counter()
    status, res8 = http_post_json(f"{EXPRESS_URL}/api/ml/media/image", {"imageBase64": b64_8, "mimeType": "image/png"})
    lat8 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Faces: {res8.get('faces_detected')} | Manip Prob: {res8.get('manipulation_probability')} | Deepfake Status: {res8.get('deepfake_status')} | Calibrated: {res8.get('is_deepfake_calibrated')} | Latency: {lat8:.1f}ms")
    results["case_8_manipulated_face"] = {
        "faces_detected": res8.get('faces_detected'), "manipulation_probability": res8.get('manipulation_probability'),
        "deepfake_status": res8.get('deepfake_status'), "is_calibrated": res8.get('is_deepfake_calibrated'), "latency_ms": lat8
    }

    # Case 9: Genuine Speech
    print("\n--- [CASE 9] Genuine Speech (AASIST on JFK 1961 recording) ---")
    with open("real_human_speech.flac", "rb") as f:
        b64_9 = base64.b64encode(f.read()).decode('utf-8')
    t0 = time.perf_counter()
    status, res9 = http_post_json(f"{EXPRESS_URL}/api/ml/media/audio", {"audioBase64": b64_9, "mimeType": "audio/flac"})
    lat9 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Spoof Status: {res9.get('spoof_status')} | Spoof Prob: {res9.get('spoof_probability')} | Calibrated: {res9.get('is_spoof_calibrated')} | Latency: {lat9:.1f}ms")
    print(f"Explanation: {res9.get('explanation')}")
    results["case_9_genuine_speech"] = {
        "spoof_status": res9.get('spoof_status'), "spoof_probability": res9.get('spoof_probability'),
        "is_calibrated": res9.get('is_spoof_calibrated'), "explanation": res9.get('explanation'), "latency_ms": lat9
    }

    # Case 10: Synthetic Speech
    print("\n--- [CASE 10] Synthetic Speech (AASIST on Neural Tamil TTS) ---")
    with open("test_ta_tts.mp3", "rb") as f:
        b64_10 = base64.b64encode(f.read()).decode('utf-8')
    t0 = time.perf_counter()
    status, res10 = http_post_json(f"{EXPRESS_URL}/api/ml/media/audio", {"audioBase64": b64_10, "mimeType": "audio/mp3"})
    lat10 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Spoof Status: {res10.get('spoof_status')} | Spoof Prob: {res10.get('spoof_probability')} | Calibrated: {res10.get('is_spoof_calibrated')} | Latency: {lat10:.1f}ms")
    print(f"Explanation: {res10.get('explanation')}")
    results["case_10_synthetic_speech"] = {
        "spoof_status": res10.get('spoof_status'), "spoof_probability": res10.get('spoof_probability'),
        "is_calibrated": res10.get('is_spoof_calibrated'), "explanation": res10.get('explanation'), "latency_ms": lat10
    }

    # Case 11: Actual Video with Faces
    print("\n--- [CASE 11] Actual Video with Faces ---")
    import cv2
    v_path = "test_video_face.mp4"
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(v_path, fourcc, 10, (320, 240))
    face_raw = cv2.imread("ml_service/tests/eval_faces/real_biden.jpg")
    face_fit = cv2.resize(face_raw, (320, 240)) if face_raw is not None else np.zeros((240, 320, 3), dtype=np.uint8)
    for i in range(20):
        out.write(face_fit)
    out.release()
    with open(v_path, "rb") as f:
        v_bytes = f.read()

    t0 = time.perf_counter()
    status, res11 = http_post_raw(f"{EXPRESS_URL}/api/ml/media/video", v_bytes, "video/mp4")
    lat11 = (time.perf_counter() - t0) * 1000
    print(f"Status: {status} | Frames: {res11.get('frames_analyzed')} | Deepfake Status: {res11.get('deepfake_status')} | Calibrated: {res11.get('is_deepfake_calibrated')} | Latency: {lat11:.1f}ms")
    print(f"Explanation: {res11.get('explanation')}")
    results["case_11_video_with_faces"] = {
        "frames_analyzed": res11.get('frames_analyzed'), "deepfake_status": res11.get('deepfake_status'),
        "is_calibrated": res11.get('is_deepfake_calibrated'), "explanation": res11.get('explanation'), "latency_ms": lat11
    }

    with open("ml_service/models/11_test_cases_results.json", "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print("\nAll 11 test cases saved to ml_service/models/11_test_cases_results.json")

if __name__ == "__main__":
    run_all_11()

