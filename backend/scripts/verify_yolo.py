"""CLI smoke test for running a real local YOLO .pt model through RoadSense-AI.

Usage:
    python backend/scripts/verify_yolo.py path/to/road-hazards.pt path/to/photo.jpg
"""
from __future__ import annotations

import base64
import json
import mimetypes
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT))

from backend.app.hazard_analyzer import analyze_hazard_photo  # noqa: E402


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print("Usage: python backend/scripts/verify_yolo.py <model.pt> <image.jpg|png|webp>")
        return 2

    model_path = Path(argv[1]).resolve()
    image_path = Path(argv[2]).resolve()
    if not model_path.is_file():
        print(f"ERROR: model file not found: {model_path}")
        return 1
    if not image_path.is_file():
        print(f"ERROR: image file not found: {image_path}")
        return 1

    mime_type, _ = mimetypes.guess_type(str(image_path))
    if mime_type not in {"image/jpeg", "image/png", "image/webp"}:
        mime_type = "image/jpeg"

    os.environ["ROADSENSE_YOLO_MODEL"] = str(model_path)
    encoded = base64.b64encode(image_path.read_bytes()).decode("ascii")
    result = analyze_hazard_photo(encoded, mime_type)
    print(json.dumps(result, indent=2))
    return 0 if result.get("provider") == "yolo" else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
