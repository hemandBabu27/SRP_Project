import os
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.responses import JSONResponse

APP_KEY = os.getenv("TRACE_FACE_API_KEY", "")
MODEL_DIR = Path(os.getenv("MODEL_DIR", "/models"))
DETECTOR_PATH = MODEL_DIR / "face_detection_yunet_2023mar.onnx"
RECOGNIZER_PATH = MODEL_DIR / "face_recognition_sface_2021dec.onnx"
MAX_IMAGE_BYTES = 10 * 1024 * 1024
COSINE_REVIEW_THRESHOLD = float(os.getenv("COSINE_REVIEW_THRESHOLD", "0.363"))

app = FastAPI(
    title="TRACE Face Comparison API",
    version="0.1.0",
    description="Private, consent-gated face comparison that returns review leads, never identity claims.",
)

_detector = None
_recognizer = None


def models_ready() -> bool:
    return DETECTOR_PATH.is_file() and RECOGNIZER_PATH.is_file()


def load_models():
    global _detector, _recognizer
    if not models_ready():
        raise RuntimeError("YuNet/SFace model files are missing.")
    if _detector is None:
        _detector = cv2.FaceDetectorYN_create(
            str(DETECTOR_PATH), "", (320, 320), 0.75, 0.3, 5000
        )
    if _recognizer is None:
        _recognizer = cv2.FaceRecognizerSF_create(str(RECOGNIZER_PATH), "")


@app.on_event("startup")
def startup():
    if models_ready():
        load_models()


def require_api_key(provided: str | None):
    if not APP_KEY:
        raise HTTPException(status_code=503, detail="Server authentication is not configured.")
    if not provided or not __import__("hmac").compare_digest(provided, APP_KEY):
        raise HTTPException(status_code=401, detail="Unauthorized")


async def read_image(upload: UploadFile) -> np.ndarray:
    if upload.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, or WebP image.")
    raw = await upload.read(MAX_IMAGE_BYTES + 1)
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Each image must be 10 MB or smaller.")
    if not raw:
        raise HTTPException(status_code=400, detail="An image is empty.")
    image = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=400, detail="The uploaded file is not a valid image.")
    return image


def embedding(image: np.ndarray) -> np.ndarray:
    height, width = image.shape[:2]
    _detector.setInputSize((width, height))
    _, faces = _detector.detect(image)
    if faces is None or len(faces) == 0:
        raise HTTPException(status_code=422, detail="No detectable face was found. Try a clearer, front-facing photo.")
    # Case photos may contain background people. Use the largest face only when it
    # is clearly dominant; otherwise refuse an ambiguous comparison rather than
    # silently comparing the wrong person.
    ranked = sorted(faces, key=lambda face: float(face[2]) * float(face[3]), reverse=True)
    if len(ranked) > 1:
        largest_area = float(ranked[0][2]) * float(ranked[0][3])
        second_area = float(ranked[1][2]) * float(ranked[1][3])
        if second_area <= 0 or largest_area < second_area * 1.8:
            raise HTTPException(
                status_code=422,
                detail="More than one similarly prominent face was found. Upload a photo focused on one person.",
            )
    aligned = _recognizer.alignCrop(image, ranked[0])
    feature = _recognizer.feature(aligned)
    return feature.astype(np.float32)


@app.get("/health")
def health():
    return {
        "ok": models_ready(),
        "service": "TRACE Face Comparison API",
        "models": {"yunet": DETECTOR_PATH.is_file(), "sface": RECOGNIZER_PATH.is_file()},
    }


@app.post("/v1/compare")
async def compare_images(
    reference: UploadFile = File(...),
    candidate: UploadFile = File(...),
    x_trace_face_key: str | None = Header(default=None),
):
    require_api_key(x_trace_face_key)
    try:
        load_models()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    reference_image = await read_image(reference)
    candidate_image = await read_image(candidate)
    ref_feature = embedding(reference_image)
    candidate_feature = embedding(candidate_image)

    score = float(_recognizer.match(ref_feature, candidate_feature, cv2.FaceRecognizerSF_FR_COSINE))
    # The threshold is a screening threshold, not an identity decision or calibrated probability.
    return JSONResponse({
        "comparison": "REVIEW_CANDIDATE" if score >= COSINE_REVIEW_THRESHOLD else "NO_REVIEW_FLAG",
        "cosine_similarity": round(score, 4),
        "review_threshold": COSINE_REVIEW_THRESHOLD,
        "is_identity_confirmation": False,
        "message": (
            "Similarity exceeded the configured screening threshold. An authorized reviewer "
            "must independently verify this lead."
            if score >= COSINE_REVIEW_THRESHOLD
            else "Similarity did not exceed the configured screening threshold. This does not rule out a match."
        ),
    })
