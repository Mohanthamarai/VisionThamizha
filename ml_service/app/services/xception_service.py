import os
import io
import cv2
import numpy as np
import torch
import torch.nn as nn
from PIL import Image
from typing import List, Tuple, Optional

from ..config import DEVICE, XCEPTION_WEIGHTS_PATH
from ..schemas import MediaImageResponse, ModelStatusEnum
from ..model_registry import registry
from ..models.xception_net import Xception, XCEPTION_TRANSFORMS


class XceptionDeepfakeService:
    def __init__(self):
        self.device = DEVICE
        self.model: Optional[Xception] = None
        self.is_loaded = False
        self.is_calibrated = False
        self.face_cascade = None
        self.init_face_detector()
        self.load_model()

    def init_face_detector(self):
        cascade_path = cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
        self.face_cascade = cv2.CascadeClassifier(cascade_path)

    def load_model(self):
        try:
            if os.path.exists(XCEPTION_WEIGHTS_PATH):
                print(f"[Xception] Loading fine-tuned deepfake weights from {XCEPTION_WEIGHTS_PATH}...")
                model = Xception(num_classes=2).to(self.device)
                state_dict = torch.load(XCEPTION_WEIGHTS_PATH, map_location=self.device, weights_only=False)
                if "state_dict" in state_dict:
                    state_dict = state_dict["state_dict"]

                model.load_state_dict(state_dict, strict=True)
                model.eval()
                self.model = model
                self.is_loaded = True
                self.is_calibrated = False  # Not calibrated for general deepfakes (StyleGAN/FFHQ only)
                registry.update_status(
                    "xception",
                    ModelStatusEnum.EXPERIMENTAL,
                    f"Xception deepfake detector loaded on {self.device}. Trained on FFHQ + StyleGAN 140k dataset. EXPERIMENTAL: Not calibrated for general deepfake detection or cross-generator transfer.",
                    calibrated=False
                )
                print("[Xception] Deepfake weights loaded successfully (EXPERIMENTAL).")
            else:
                print(f"[Xception] No deepfake weights found at {XCEPTION_WEIGHTS_PATH}.")
                self.model = None
                self.is_loaded = False
                self.is_calibrated = False
                registry.update_status(
                    "xception",
                    ModelStatusEnum.MODEL_NOT_READY,
                    "Calibrated deepfake checkpoint (xception_deepfake.pth) missing. ImageNet weights are not used for deepfake classification.",
                    calibrated=False
                )
        except Exception as e:
            print(f"[Xception] Initialization error: {e}")
            self.model = None
            self.is_loaded = False
            self.is_calibrated = False
            registry.update_status("xception", ModelStatusEnum.FAILED, str(e))

    def detect_faces(self, image_np: np.ndarray) -> List[List[int]]:
        """
        Detects frontal faces in RGB image, returning bounding boxes [x, y, w, h].
        """
        if self.face_cascade is None:
            return []
        gray = cv2.cvtColor(image_np, cv2.COLOR_RGB2GRAY)
        faces = self.face_cascade.detectMultiScale(
            gray,
            scaleFactor=1.1,
            minNeighbors=4,
            minSize=(30, 30)
        )
        return [list(map(int, box)) for box in faces]

    def evaluate_face_crop(self, face_pil: Image.Image) -> Tuple[float, float]:
        """
        Evaluates a single cropped face PIL Image.
        Returns (manipulation_prob, bonafide_prob).
        Index 0 = FAKE (manipulated), Index 1 = REAL (bonafide).
        """
        if self.model is None or not self.is_loaded:
            raise RuntimeError("Xception deepfake model is not loaded.")

        tensor = XCEPTION_TRANSFORMS(face_pil).unsqueeze(0).to(self.device)
        with torch.no_grad():
            logits = self.model(tensor)
            probs = torch.softmax(logits, dim=-1).squeeze(0).tolist()
            fake_prob = float(probs[0])
            real_prob = float(probs[1])
        return fake_prob, real_prob

    def analyze_image(self, image_bytes: bytes) -> MediaImageResponse:
        """
        Inspects an image for faces and manipulation.
        Returns:
          - INCONCLUSIVE if no faces detected.
          - POSSIBLE_MANIPULATION_DETECTED if manipulation_probability > 0.50
          - NO_CLEAR_MANIPULATION_DETECTED otherwise
          - MODEL_NOT_READY if weights are missing.
        """
        try:
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as e:
            return MediaImageResponse(
                faces_detected=0,
                face_boxes=[],
                manipulation_detected=None,
                manipulation_probability=None,
                deepfake_status=ModelStatusEnum.FAILED.value,
                is_deepfake_calibrated=False,
                explanation=f"Image decoding failed: {str(e)}",
                ocr_result=None
            )

        image_np = np.array(image)
        face_boxes = self.detect_faces(image_np)
        faces_count = len(face_boxes)

        if not self.is_loaded or self.model is None:
            status_text = (
                f"{faces_count} face(s) located. Facial deepfake classification head weights missing. "
                "Per system integrity constraints, uncheckpointed ImageNet weights cannot produce deepfake scores. "
                "Status: MODEL_NOT_READY."
            )
            return MediaImageResponse(
                faces_detected=faces_count,
                face_boxes=face_boxes,
                manipulation_detected=None,
                manipulation_probability=None,
                deepfake_status=ModelStatusEnum.MODEL_NOT_READY.value,
                is_deepfake_calibrated=False,
                explanation=status_text,
                ocr_result=None
            )

        # If no face is detected
        if faces_count == 0:
            return MediaImageResponse(
                faces_detected=0,
                face_boxes=[],
                manipulation_detected=None,
                manipulation_probability=None,
                deepfake_status=ModelStatusEnum.INCONCLUSIVE.value,
                is_deepfake_calibrated=False,
                explanation="No human faces detected in the image to inspect for manipulation. Verdict: INCONCLUSIVE.",
                ocr_result=None
            )

        # Evaluate each face with padding
        face_probs = []
        img_w, img_h = image.size

        for (x, y, w, h) in face_boxes:
            # Expand bbox by 15% margin
            pad_w = int(w * 0.15)
            pad_h = int(h * 0.15)
            x0 = max(0, x - pad_w)
            y0 = max(0, y - pad_h)
            x1 = min(img_w, x + w + pad_w)
            y1 = min(img_h, y + h + pad_h)

            crop = image.crop((x0, y0, x1, y1))
            try:
                fake_prob, _ = self.evaluate_face_crop(crop)
                face_probs.append(fake_prob)
            except Exception as e:
                print(f"[Xception] Error analyzing face crop: {e}")

        if not face_probs:
            return MediaImageResponse(
                faces_detected=faces_count,
                face_boxes=face_boxes,
                manipulation_detected=None,
                manipulation_probability=None,
                deepfake_status=ModelStatusEnum.INCONCLUSIVE.value,
                is_deepfake_calibrated=False,
                explanation="Faces detected but could not be evaluated due to cropping/resolution errors. Verdict: INCONCLUSIVE.",
                ocr_result=None
            )

        max_fake_prob = max(face_probs)
        is_manipulated = max_fake_prob > 0.50
        status = "POSSIBLE_MANIPULATION_DETECTED" if is_manipulated else "NO_CLEAR_MANIPULATION_DETECTED"

        explanation = (
            f"{faces_count} face(s) evaluated with Xception detector. "
            f"Peak facial manipulation probability: {max_fake_prob:.2%}. "
            f"Verdict: {status} (EXPERIMENTAL). "
            f"Note: Model is trained only on StyleGAN/FFHQ crops; cross-generator transfer on compressed FaceForensics++ (FaceSwap, Deepfakes, NeuralTextures) is uncalibrated. Output is advisory only."
        )

        return MediaImageResponse(
            faces_detected=faces_count,
            face_boxes=face_boxes,
            manipulation_detected=is_manipulated,
            manipulation_probability=round(max_fake_prob, 4),
            deepfake_status=status,
            is_deepfake_calibrated=False,
            explanation=explanation,
            ocr_result=None
        )


xception_service = XceptionDeepfakeService()
