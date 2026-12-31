from __future__ import annotations

from datetime import datetime
from typing import Any

from .civic_open_data import CITIES, fetch_city_hazards, normalize_city_record

_SEATTLE = CITIES["seattle"]
SEATTLE_311_ENDPOINT = _SEATTLE.endpoint
SEATTLE_311_SOURCE = _SEATTLE.source
SEATTLE_311_PORTAL_URL = _SEATTLE.portal_url
CATEGORY_QUERIES = _SEATTLE.category_queries
SEATTLE_BOUNDS = _SEATTLE.bounds


def normalize_seattle_record(
    record: dict[str, Any],
    category: str,
    now: datetime | None = None,
) -> dict[str, Any] | None:
    return normalize_city_record(record, _SEATTLE, category, now=now)


def fetch_seattle_hazards(limit: int = 40, timeout: float = 15.0) -> list[dict[str, Any]]:
    return fetch_city_hazards("seattle", limit=limit, timeout=timeout)
