"""
Vision Thamizha - OCR Quality Evaluation Script
Evaluates EasyOCR performance on Tamil and English text rendering.
Calculates Character Error Rate (CER), Word Error Rate (WER), and latency.
"""
import sys
import os
import io
import time
import unicodedata
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

# Ensure UTF-8 output on Windows
sys.stdout.reconfigure(encoding='utf-8')

# Add parent directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')))

from ml_service.app.services.ocr_service import OCRService


def levenshtein_distance(s1: str, s2: str) -> int:
    """Standard Levenshtein edit distance."""
    m, n = len(s1), len(s2)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if s1[i - 1] == s2[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    return dp[m][n]


def compute_cer(reference: str, hypothesis: str) -> float:
    """Character Error Rate: Levenshtein distance divided by reference length."""
    # Normalize unicode to NFC for fair comparison
    ref_norm = unicodedata.normalize('NFC', reference.strip())
    hyp_norm = unicodedata.normalize('NFC', hypothesis.strip())
    if not ref_norm:
        return 0.0 if not hyp_norm else 1.0
    dist = levenshtein_distance(ref_norm, hyp_norm)
    return dist / len(ref_norm)


def render_text_image(text: str, font_path: str, font_size: int = 36, bg_color=(255, 255, 255), fg_color=(0, 0, 0), padding: int = 30) -> Image.Image:
    """Renders text cleanly onto an RGB PIL Image."""
    font = ImageFont.truetype(font_path, font_size)
    
    # Calculate bounding box
    dummy_img = Image.new('RGB', (100, 100), color=bg_color)
    draw = ImageDraw.Draw(dummy_img)
    bbox = draw.textbbox((0, 0), text, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]
    
    img_w = max(text_w + padding * 2, 200)
    img_h = max(text_h + padding * 2, 80)
    
    img = Image.new('RGB', (img_w, img_h), color=bg_color)
    draw = ImageDraw.Draw(img)
    draw.text((padding, padding), text, font=font, fill=fg_color)
    return img


def add_gaussian_noise(image: Image.Image, sigma: float = 15.0) -> Image.Image:
    arr = np.array(image, dtype=np.float32)
    noise = np.random.normal(0, sigma, arr.shape)
    noisy_arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
    return Image.fromarray(noisy_arr)


def main():
    print("=" * 70)
    print("VISION THAMIZHA — OCR SERVICE QUALITY EVALUATION")
    print("=" * 70)

    font_path_ta = r"C:\Windows\Fonts\Nirmala.ttc"
    font_path_en = r"C:\Windows\Fonts\arial.ttf"

    print(f"Loading OCRService...")
    ocr = OCRService()
    loaded = ocr._ensure_reader()
    if not loaded:
        print("ERROR: OCR reader failed to initialize.")
        return

    test_cases = [
        {
            "id": "EN_CLEAN_1",
            "lang": "en",
            "desc": "English clean headline uppercase",
            "text": "VISION THAMIZHA FACT CHECK SYSTEM",
            "font": font_path_en,
            "transform": None,
        },
        {
            "id": "EN_CLEAN_2",
            "lang": "en",
            "desc": "English clean sentence case with numbers",
            "text": "Semiconductor plant established in 2026 with 50000 jobs",
            "font": font_path_en,
            "transform": None,
        },
        {
            "id": "TA_CLEAN_1",
            "lang": "ta",
            "desc": "Tamil clean standard phrase",
            "text": "செய்தி உண்மை சரிபார்ப்பு",
            "font": font_path_ta,
            "transform": None,
        },
        {
            "id": "TA_CLEAN_2",
            "lang": "ta",
            "desc": "Tamil news headline with compound glyphs",
            "text": "அரசு ஊழியர்களுக்கு அகவிலைப்படி உயர்வு",
            "font": font_path_ta,
            "transform": None,
        },
        {
            "id": "TA_CLEAN_3",
            "lang": "ta",
            "desc": "Tamil complex consonants and vowel modifiers",
            "text": "வங்கி சேவை மற்றும் பணப்பரிவர்த்தனை விவரங்கள்",
            "font": font_path_ta,
            "transform": None,
        },
        {
            "id": "MIXED_1",
            "lang": "mixed",
            "desc": "Bilingual Tamil + English mixed claim banner",
            "text": "Breaking News: தமிழ்நாடு தேர்தல் 2026",
            "font": font_path_ta,
            "transform": None,
        },
        {
            "id": "TA_NOISY",
            "lang": "ta",
            "desc": "Tamil with Gaussian noise (degraded quality)",
            "text": "செய்தி உண்மை சரிபார்ப்பு",
            "font": font_path_ta,
            "transform": lambda img: add_gaussian_noise(img, sigma=20.0),
        },
        {
            "id": "TA_BLURRED",
            "lang": "ta",
            "desc": "Tamil with mild Gaussian blur (camera defocus)",
            "text": "அரசு ஊழியர்களுக்கு அகவிலைப்படி உயர்வு",
            "font": font_path_ta,
            "transform": lambda img: img.filter(ImageFilter.GaussianBlur(radius=1.2)),
        },
    ]

    results = []
    print("\nRunning OCR on benchmark cases...")
    print("-" * 70)

    for tc in test_cases:
        img = render_text_image(tc["text"], tc["font"])
        if tc["transform"]:
            img = tc["transform"](img)

        # Convert PIL to bytes
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        image_bytes = buf.getvalue()

        t0 = time.perf_counter()
        ocr_response = ocr.extract_text(image_bytes)
        latency = (time.perf_counter() - t0) * 1000

        pred_text = ocr_response.extracted_text.strip()
        cer = compute_cer(tc["text"], pred_text)

        confidences = [b.confidence for b in ocr_response.blocks]
        avg_conf = sum(confidences) / len(confidences) if confidences else 0.0

        res = {
            "id": tc["id"],
            "lang": tc["lang"],
            "desc": tc["desc"],
            "reference": tc["text"],
            "predicted": pred_text,
            "cer": cer,
            "confidence": avg_conf,
            "latency_ms": latency,
            "blocks_count": len(ocr_response.blocks),
        }
        results.append(res)

        print(f"[{tc['id']}] {tc['desc']}")
        print(f"  Reference : {tc['text']}")
        print(f"  Predicted : {pred_text}")
        print(f"  CER       : {cer:.4f} ({cer*100:.2f}%)")
        print(f"  Confidence: {avg_conf:.4f} | Latency: {latency:.1f}ms")
        print("-" * 70)

    # Summary statistics
    en_cers = [r["cer"] for r in results if r["lang"] == "en"]
    ta_clean_cers = [r["cer"] for r in results if r["lang"] == "ta" and "NOISY" not in r["id"] and "BLURRED" not in r["id"]]
    ta_degraded_cers = [r["cer"] for r in results if "NOISY" in r["id"] or "BLURRED" in r["id"]]
    all_cers = [r["cer"] for r in results]

    print("\n" + "=" * 70)
    print("OCR BENCHMARK SUMMARY")
    print("=" * 70)
    print(f"Total Test Cases Evaluated : {len(results)}")
    print(f"Mean CER - English Clean   : {np.mean(en_cers)*100:.2f}%")
    print(f"Mean CER - Tamil Clean     : {np.mean(ta_clean_cers)*100:.2f}%")
    print(f"Mean CER - Tamil Degraded  : {np.mean(ta_degraded_cers)*100:.2f}%")
    print(f"Overall Mean CER           : {np.mean(all_cers)*100:.2f}%")
    print(f"Mean Inference Latency     : {np.mean([r['latency_ms'] for r in results]):.1f} ms")
    print("=" * 70)


if __name__ == "__main__":
    main()
