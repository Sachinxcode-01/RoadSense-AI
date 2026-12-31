from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

import httpx

SEATTLE_311_ENDPOINT = "https://data.seattle.gov/resource/5ngg-rpne.json"
SEATTLE_311_SOURCE = "seattle-311"
SEATTLE_311_PORTAL_URL = (
    "https://data.seattle.gov/City-Administration/Customer-Service-Requests/5ngg-rpne"
)

# Maps City of Seattle "Find It, Fix It" intake types to RoadSense-AI categories.
CATEGORY_QUERIES: dict[str, tuple[str, ...]] = {
    "Pothole": ("Pothole",),
    "Flooding": ("Clogged Storm Drain",),
    "Obstruction": ("Overgrown Vegetation", "Snow and Ice", "Damaged Sidewalk"),
    "Poor Lighting": ("Streetlight Maintenance",),
}

# Reasonable geographic bounds for City of Seattle to reject bad/missing geocodes.
SEATTLE_BOUNDS = (47.45, 47.75, -122.46, -122.22)  # min_lat, max_lat, min_lng, max_lng

_CLOSED_STATUSES = {"closed", "completed", "resolved", "cancelled", "canceled"}


def _parse_iso_utc(raw: str | None) -> str:
    if not raw:
        return datetime.now(timezone.utc).isoformat()
    cleaned = raw.strip()
    if cleaned.endswith("Z"):
        cleaned = f"{cleaned[:-1]}+00:00"
    try:
        dt = datetime.fromisoformat(cleaned)
    except ValueError:
        return datetime.now(timezone.utc).isoformat()
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat()


def _format_location(raw: str | None) -> str:
    if not raw:
        return ""
    cleaned = " ".join(raw.replace(", SEATTLE, WA", "").strip().split())
    parts = cleaned.rsplit(" ", 1)
    if len(parts) == 2 and parts[1].isdigit() and len(parts[1]) == 5:
        cleaned = parts[0]
    titled = cleaned.title()
    titled = re.sub(r"\b(Ne|Nw|Se|Sw|Wa)\b", lambda m: m.group(1).upper(), titled)
    titled = re.sub(r"(\d)(St|Nd|Rd|Th)\b", lambda m: f"{m.group(1)}{m.group(2).lower()}", titled)
    return titled[:200]


def _derive_severity(category: str, intake_type: str, status_name: str, age_days: float) -> str:
    if status_name.lower() in _CLOSED_STATUSES:
        return "Low"
    if intake_type == "Snow and Ice":
        return "High"
    if category == "Pothole":
        return "High" if age_days >= 3 else "Moderate"
    if category == "Flooding":
        return "High" if age_days <= 3 else "Moderate"
    if category == "Obstruction":
        return "Moderate"
    return "Low"


def normalize_seattle_record(
    record: dict[str, Any],
    category: str,
    now: datetime | None = None,
) -> dict[str, Any] | None:
    sr_number = str(record.get("servicerequestnumber") or "").strip()
    if not sr_number:
        return None

    location = _format_location(record.get("location"))
    if not location:
        return None

    try:
        lat = float(record["latitude"])
        lng = float(record["longitude"])
    except (KeyError, TypeError, ValueError):
        return None

    min_lat, max_lat, min_lng, max_lng = SEATTLE_BOUNDS
    if not (min_lat <= lat <= max_lat and min_lng <= lng <= max_lng):
        return None

    intake_type = str(record.get("webintakeservicerequests") or category).strip()
    status_name = str(record.get("servicerequeststatusname") or "Open").strip()
    status = "Resolved" if status_name.lower() in _CLOSED_STATUSES else "Active"
    department = str(record.get("departmentname") or "").strip()
    neighborhood = str(record.get("community_reporting_area") or "").strip().title()
    method = str(record.get("methodreceivedname") or "").strip()
    reported_at = _parse_iso_utc(record.get("createddate"))

    ref_now = now or datetime.now(timezone.utc)
    try:
        dt = datetime.fromisoformat(reported_at)
        age_days = max(0.0, (ref_now - dt).total_seconds() / 86_400.0)
    except ValueError:
        age_days = 0.0

    severity = _derive_severity(category, intake_type, status_name, age_days)

    note_parts = [f"Seattle 311 ({intake_type}) · SR #{sr_number} · Status: {status_name}"]
    if neighborhood:
        note_parts.append(f"Area: {neighborhood}")
    if department:
        note_parts.append(f"Dept: {department}")
    if method:
        note_parts.append(f"Via: {method}")
    note = " | ".join(note_parts)[:1000]

    return {
        "id": f"seattle-{sr_number}",
        "location": location,
        "category": category,
        "severity": severity,
        "note": note,
        "reportedAt": reported_at,
        "confirmations": 1,
        "isDemo": False,
        "coords": {"lat": round(lat, 5), "lng": round(lng, 5)},
        "status": status,
        "source": SEATTLE_311_SOURCE,
        "referenceId": sr_number,
    }


def fetch_seattle_hazards(
    limit: int = 40,
    timeout: float = 15.0,
) -> list[dict[str, Any]]:
    safe_limit = max(4, min(100, limit))
    per_category = max(1, (safe_limit + len(CATEGORY_QUERIES) - 1) // len(CATEGORY_QUERIES))
    now = datetime.now(timezone.utc)
    results: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    with httpx.Client(timeout=timeout, headers={"User-Agent": "RoadSense-AI/0.4"}) as client:
        for category, intake_types in CATEGORY_QUERIES.items():
            in_list = ",".join(f"'{t.replace(chr(39), chr(39)*2)}'" for t in intake_types)
            params = {
                "$select": (
                    "servicerequestnumber,webintakeservicerequests,departmentname,"
                    "createddate,methodreceivedname,servicerequeststatusname,"
                    "location,latitude,longitude,community_reporting_area"
                ),
                "$where": (
                    f"webintakeservicerequests IN ({in_list}) "
                    "AND latitude IS NOT NULL AND longitude IS NOT NULL "
                    "AND location IS NOT NULL"
                ),
                "$order": "createddate DESC",
                # Over-fetch to tolerate out-of-bounds/blank records and duplicate locations.
                "$limit": str(min(150, per_category * 4)),
            }
            resp = client.get(SEATTLE_311_ENDPOINT, params=params)
            resp.raise_for_status()
            payload = resp.json()
            if not isinstance(payload, list):
                raise ValueError("Unexpected response shape from Seattle Open Data.")

            by_spot: dict[tuple[str, str], dict[str, Any]] = {}
            added = 0
            for raw in payload:
                if not isinstance(raw, dict):
                    continue
                item = normalize_seattle_record(raw, category, now=now)
                if item is None or item["id"] in seen_ids:
                    continue
                seen_ids.add(item["id"])
                spot_key = (category, item["location"].lower())
                if spot_key in by_spot:
                    by_spot[spot_key]["confirmations"] += 1
                    continue
                if added >= per_category:
                    continue
                by_spot[spot_key] = item
                results.append(item)
                added += 1

    results.sort(key=lambda h: h["reportedAt"], reverse=True)
    return results[:safe_limit]
