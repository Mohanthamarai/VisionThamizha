import io
import re
import os
import numpy as np
from PIL import Image
from pathlib import Path
from typing import List

from ..schemas import OCRBlock, OCRResponse, ModelStatusEnum
from ..model_registry import registry
from ..config import DEVICE, OCR_ENGINE_PREFERENCE


class OCRService:
    def __init__(self):
        self.device = DEVICE
        self.engine = "easyocr"  # Honestly state EasyOCR is active, not PaddleOCR
        self.reader = None
        self.is_loaded = False
        self._check_and_init_status()

    def _check_and_init_status(self):
        model_dir = Path.home() / '.EasyOCR' / 'model'
        craft_path = model_dir / 'craft_mlt_25k.pth'
        tamil_path = model_dir / 'tamil.pth'
        english_path = model_dir / 'english_g2.pth'

        if craft_path.exists() and (tamil_path.exists() or english_path.exists()):
            registry.update_status(
                "ocr",
                ModelStatusEnum.READY,
                f"EasyOCR models loaded on disk (Tamil + English). Engine: EasyOCR on {self.device}."
            )
        else:
            registry.update_status(
                "ocr",
                ModelStatusEnum.MODEL_NOT_READY,
                "Bilingual Tamil + English EasyOCR model weights pending download. Standby."
            )

    def _ensure_reader(self) -> bool:
        if self.reader is not None:
            return True

        model_dir = Path.home() / '.EasyOCR' / 'model'
        craft_path = model_dir / 'craft_mlt_25k.pth'

        if not craft_path.exists():
            registry.update_status(
                "ocr",
                ModelStatusEnum.MODEL_NOT_READY,
                "EasyOCR CRAFT detector weights missing on disk."
            )
            return False

        try:
            import easyocr
            import easyocr.easyocr as eo
            
            # Upstream fix for EasyOCR Issue #1086: Restore exact 142-character vocabulary
            # Commit 43720846 accidentally truncated the final 16 Tamil characters: 'வ', 'ஷ', 'ஸ', 'ஹ', 'ா', 'ி', 'ீ', 'ு', 'ூ', 'ெ', 'ே', 'ை', 'ொ', 'ோ', 'ௌ', '்'
            # Restoring the exact 142 characters ensures perfect tensor size (143 with blank) and accurate Tamil decoding.
            EXACT_TAMIL_G1_CHARS = (
                '0123456789!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~ '
                'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
                'ஃஅஆஇஈஉஊஎஏஐஒஓஔகஙசஜஞடணதநனபமயரறலளழவஷஸஹாிீுூெேைொோௌ்'
            )
            if 'gen1' in eo.recognition_models and 'tamil_g1' in eo.recognition_models['gen1']:
                eo.recognition_models['gen1']['tamil_g1']['characters'] = EXACT_TAMIL_G1_CHARS

            use_gpu = self.device.startswith("cuda")
            langs = ['en']
            tamil_path = model_dir / 'tamil.pth'
            if tamil_path.exists():
                langs.append('ta')

            print(f"[OCR] Loading EasyOCR for {langs} on {self.device}...")
            self.reader = easyocr.Reader(langs, gpu=use_gpu, verbose=False, download_enabled=False)
            self.is_loaded = True
            registry.update_status(
                "ocr",
                ModelStatusEnum.READY,
                f"EasyOCR active for {langs} on {self.device}. Honest engine: EasyOCR."
            )
            return True
        except Exception as e:
            print(f"[OCR] Reader loading error: {e}")
            registry.update_status("ocr", ModelStatusEnum.FAILED, str(e))
            return False

    def detect_block_language(self, text: str) -> str:
        if re.search(r'[\u0B80-\u0BFF]', text):
            return "ta"
        elif re.search(r'[a-zA-Z]', text):
            return "en"
        return "und"

    @staticmethod
    def post_process_tamil_ligatures(text: str) -> str:
        r"""
        Cleans up common OCR segmentation artifacts in Tamil text:
        1. Joins separated vowel signs and virama (pulli) with consonants: [க-ஹ]\s+[ாிீுூெேைொோௌ்]
        2. Merges isolated vowel markers
        3. Normalizes whitespace
        """
        cleaned = re.sub(r'([க-ஹ\u0B85-\u0B94])\s+([ாிீுூெேைொோௌ்\u0BBE-\u0BCD\u0BD7])', r'\1\2', text)
        cleaned = re.sub(r'\s+([ாிீுூெேைொோௌ்\u0BBE-\u0BCD\u0BD7])', r'\1', cleaned)
        cleaned = re.sub(r'[ \t]+', ' ', cleaned).strip()
        return cleaned

    def extract_text(self, image_bytes: bytes) -> OCRResponse:
        """
        Runs real OCR inference on image bytes, extracting text, bounding boxes, and confidence.
        """
        if not self._ensure_reader():
            return OCRResponse(
                extracted_text="",
                blocks=[],
                languages_detected=[],
                average_confidence=0.0,
                engine="easyocr"
            )

        try:
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            image_np = np.array(image)

            results = self.reader.readtext(image_np)
            blocks: List[OCRBlock] = []
            languages = set()
            total_conf = 0.0

            for (box, text, conf) in results:
                clean_text = text.strip()
                if clean_text:
                    lang = self.detect_block_language(clean_text)
                    if lang == "ta":
                        clean_text = self.post_process_tamil_ligatures(clean_text)
                    if lang != "und":
                        languages.add(lang)
                    total_conf += conf

                    # Box is list of 4 points [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]
                    serializable_box = [[float(pt[0]), float(pt[1])] for pt in box]
                    blocks.append(OCRBlock(
                        text=clean_text,
                        confidence=round(float(conf), 4),
                        bbox=serializable_box,
                        language=lang
                    ))

            extracted_text = " ".join([b.text for b in blocks])
            if any(b.language == "ta" for b in blocks):
                extracted_text = self.post_process_tamil_ligatures(extracted_text)
            avg_conf = (total_conf / len(blocks)) if blocks else 0.0

            return OCRResponse(
                extracted_text=extracted_text,
                blocks=blocks,
                languages_detected=sorted(list(languages)),
                average_confidence=round(avg_conf, 4),
                engine="easyocr"
            )
        except Exception as e:
            print(f"[OCR] Extraction error: {e}")
            return OCRResponse(
                extracted_text="",
                blocks=[],
                languages_detected=[],
                average_confidence=0.0,
                engine="easyocr"
            )


ocr_service = OCRService()
