from __future__ import annotations

import base64
import binascii
import io
import json
import os
import re
from typing import Any

import httpx

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = 4 * 1024 * 1024  # 4 MB decoded limit
VALID_CATEGORIES = ("Pothole", "Flooding", "Obstruction", "Poor Lighting")
VALID_SEVERITIES = ("Low", "Moderate", "High")

GEMINI_MODEL = os.environ.get("GEMINI_VISION_MODEL", "gemini-2.0-flash")

# Maps common YOLO / RDD2022 road-damage and street-hazard class names to RoadSense categories.
_YOLO_CLASS_MAP: tuple[tuple[tuple[str, ...], str, str], ...] = (
    (("pothole", "d40", "crack", "d00", "d10", "d20", "rutting", "road damage"), "Pothole", "High"),
    (("flood", "water", "puddle", "drain", "submerged"), "Flooding", "High"),
    (("debris", "tree", "branch", "cone", "barrier", "obstacle", "obstruction", "trash", "rock", "block"), "Obstruction", "Moderate"),
    (("dark", "streetlight", "lamp", "light out", "shadow"), "Poor Lighting", "Moderate"),
)

_yolo_model_cache: dict[str, Any] = {}


def _map_yolo_label(label: str) -> tuple[str, str]:
    lowered = label.strip().lower()
    for keywords, category, severity in _YOLO_CLASS_MAP:
        if any(re.search(rf"(?<![a-z]){re.escape(kw)}(?![a-z])", lowered) for kw in keywords):
            return category, severity
    return "Obstruction", "Moderate"


def _analyze_with_yolo(image_bytes: bytes, model_path: str) -> dict[str, Any]:
    """Run real YOLO inference via ultralytics when ROADSENSE_YOLO_MODEL points to valid weights."""
    from PIL import Image
    from ultralytics import YOLO  # type: ignore[import-not-found]

    model = _yolo_model_cache.get(model_path)
    if model is None:
        model = YOLO(model_path)
        _yolo_model_cache[model_path] = model

    with Image.open(io.BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        width, height = rgb.size
        predictions = model.predict(source=rgb, verbose=False, conf=0.25)

    detections: list[dict[str, Any]] = []
    if predictions:
        result = predictions[0]
        names = getattr(result, "names", {}) or {}
        boxes = getattr(result, "boxes", None)
        if boxes is not None:
            for box in boxes:
                cls_idx = int(box.cls[0].item())
                conf = float(box.conf[0].item())
                label = str(names.get(cls_idx, f"class-{cls_idx}"))
                x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                category, severity = _map_yolo_label(label)
                detections.append(
                    {
                        "label": label,
                        "category": category,
                        "severity": severity,
                        "confidence": round(max(0.0, min(1.0, conf)), 2),
                        "box": {
                            "x": round(max(0.0, min(1.0, x1 / max(1, width))), 4),
                            "y": round(max(0.0, min(1.0, y1 / max(1, height))), 4),
                            "w": round(max(0.0, min(1.0, (x2 - x1) / max(1, width))), 4),
                            "h": round(max(0.0, min(1.0, (y2 - y1) / max(1, height))), 4),
                        },
                    }
                )

    detections.sort(key=lambda d: d["confidence"], reverse=True)
    if detections:
        top = detections[0]
        return {
            "category": top["category"],
            "severity": top["severity"],
            "confidence": top["confidence"],
            "summary": f"YOLO detected {len(detections)} object(s); top match: {top['label']} ({int(top['confidence'] * 100)}%).",
            "provider": "yolo",
            "detections": detections[:12],
        }

    return {
        "category": "Pothole",
        "severity": "Low",
        "confidence": 0.15,
        "summary": "YOLO ran successfully and found no high-confidence hazards above 25% threshold.",
        "provider": "yolo",
        "detections": [],
    }


def decode_and_validate_image(image_base64: str, mime_type: str) -> bytes:
    if mime_type not in ALLOWED_MIME_TYPES:
        raise ValueError("Unsupported image format. Upload a JPEG, PNG, or WebP photo.")
    raw_b64 = image_base64.strip()
    if "," in raw_b64 and raw_b64.startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[1]
    try:
        data = base64.b64decode(raw_b64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Invalid base64 image payload.") from exc
    if not data:
        raise ValueError("Uploaded image is empty.")
    if len(data) > MAX_IMAGE_BYTES:
        raise ValueError("Image exceeds the 4 MB limit.")

    # Verify magic bytes match claimed image type.
    is_jpeg = data.startswith(b"\xff\xd8\xff")
    is_png = data.startswith(b"\x89PNG\r\n\x1a\n")
    is_webp = data.startswith(b"RIFF") and data[8:12] == b"WEBP"
    if not (is_jpeg or is_png or is_webp):
        raise ValueError("Uploaded file is not a valid JPEG, PNG, or WebP image.")
    return data


def _analyze_with_gemini(image_bytes: bytes, mime_type: str, api_key: str) -> dict[str, Any]:
    prompt = (
        "Inspect this road/street photo for road hazards. Respond with ONLY valid JSON "
        "matching this exact schema:\n"
        '{"category": "Pothole"|"Flooding"|"Obstruction"|"Poor Lighting", '
        '"severity": "Low"|"Moderate"|"High", '
        '"confidence": <float 0.0-1.0>, '
        '"summary": "<one short sentence describing what is visible>"}\n'
        "If no obvious hazard is visible, pick the closest category with low confidence "
        "and state that clearly in summary."
    )
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    )
    resp = httpx.post(
        url,
        params={"key": api_key},
        json={
            "contents": [
                {
                    "parts": [
                        {"text": prompt},
                        {
                            "inline_data": {
                                "mime_type": mime_type,
                                "data": base64.b64encode(image_bytes).decode("ascii"),
                            }
                        },
                    ]
                }
            ],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
        },
        timeout=20.0,
    )
    resp.raise_for_status()
    payload = resp.json()
    text = (
        payload.get("candidates", [{}])[0]
        .get("content", {})
        .get("parts", [{}])[0]
        .get("text", "")
    )
    parsed = json.loads(text)
    category = parsed.get("category")
    severity = parsed.get("severity")
    if category not in VALID_CATEGORIES:
        category = "Pothole"
    if severity not in VALID_SEVERITIES:
        severity = "Moderate"
    confidence = max(0.0, min(1.0, float(parsed.get("confidence", 0.5))))
    summary = str(parsed.get("summary") or "Analyzed with Gemini Vision.").strip()[:280]
    return {
        "category": category,
        "severity": severity,
        "confidence": round(confidence, 2),
        "summary": summary,
        "provider": "gemini-vision",
        "detections": [],
    }


def _analyze_with_local_heuristics(image_bytes: bytes) -> dict[str, Any]:
    """Deterministic image-feature heuristic fallback when GEMINI_API_KEY is unset.

    shortcut: pixel brightness/color/edge statistics cannot replace a trained
    detector (e.g. YOLO or Gemini Vision); configure GEMINI_API_KEY for real
    multimodal hazard detection.
    """
    from PIL import Image, ImageFilter, ImageStat

    with Image.open(io.BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        width, height = rgb.size
        thumb = rgb.resize((160, 120))
        gray = thumb.convert("L")
        edges = gray.filter(ImageFilter.FIND_EDGES)

        mean_r, mean_g, mean_b = ImageStat.Stat(thumb).mean
        mean_luma = ImageStat.Stat(gray).mean[0]
        edge_strength = ImageStat.Stat(edges).mean[0]
        # Bottom half focuses on the road surface ahead.
        road_crop = gray.crop((0, 60, 160, 120))
        road_std = ImageStat.Stat(road_crop).stddev[0]

    # Simple transparent rules grounded in visual cues.
    if mean_luma < 62:
        category = "Poor Lighting"
        severity = "High" if mean_luma < 35 else "Moderate"
        confidence = 0.42
        summary = (
            f"Low overall brightness detected (luma {mean_luma:.0f}/255); suggests dim or "
            "poorly lit roadway. Please confirm category manually."
        )
    elif mean_b > mean_r + 14 and mean_b > mean_g + 4:
        category = "Flooding"
        severity = "Moderate"
        confidence = 0.36
        summary = (
            "Cool blue-tinted reflective surface detected; may indicate standing water or "
            "wet glare. Please confirm category manually."
        )
    elif edge_strength > 34 and mean_g > mean_r:
        category = "Obstruction"
        severity = "Moderate"
        confidence = 0.34
        summary = (
            "High visual clutter with vegetation tones detected; may indicate debris or "
            "overgrown foliage. Please confirm category manually."
        )
    else:
        category = "Pothole"
        severity = "High" if road_std > 64 else "Moderate" if road_std > 38 else "Low"
        confidence = 0.31
        summary = (
            f"Image analyzed locally ({width}×{height}, road contrast {road_std:.0f}). "
            "Heuristic estimate only — set GEMINI_API_KEY on the backend for full AI vision."
        )

    return {
        "category": category,
        "severity": severity,
        "confidence": round(confidence, 2),
        "summary": summary,
        "provider": "local-heuristic",
        "detections": [],
    }


def analyze_hazard_photo(image_base64: str, mime_type: str) -> dict[str, Any]:
    image_bytes = decode_and_validate_image(image_base64, mime_type)

    yolo_model = os.environ.get("ROADSENSE_YOLO_MODEL", "").strip()
    if yolo_model and os.path.isfile(yolo_model):
        try:
            return _analyze_with_yolo(image_bytes, yolo_model)
        except Exception as exc:
            fallback = _analyze_with_local_heuristics(image_bytes)
            fallback["summary"] = (
                f"YOLO unavailable ({exc}); fell back to local estimate. {fallback['summary']}"
            )[:320]
            return fallback

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key:
        try:
            return _analyze_with_gemini(image_bytes, mime_type, api_key)
        except (httpx.HTTPError, ValueError, KeyError, IndexError):
            fallback = _analyze_with_local_heuristics(image_bytes)
            fallback["summary"] = (
                f"Gemini Vision unavailable; fell back to local estimate. {fallback['summary']}"
            )[:320]
            return fallback
    return _analyze_with_local_heuristics(image_bytes)
