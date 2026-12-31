from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import httpx


@dataclass(frozen=True)
class CityConfig:
    key: str
    label: str
    source: str
    endpoint: str
    portal_url: str
    center_lat: float
    center_lng: float
    bounds: tuple[float, float, float, float]  # min_lat, max_lat, min_lng, max_lng
    select_fields: str
    type_field: str
    date_field: str
    lat_field: str
    lng_field: str
    location_field: str
    status_field: str
    id_field: str
    department_field: str
    area_field: str | None
    category_queries: dict[str, tuple[str, ...]]


CITIES: dict[str, CityConfig] = {
    "seattle": CityConfig(
        key="seattle",
        label="Seattle, WA",
        source="seattle-311",
        endpoint="https://data.seattle.gov/resource/5ngg-rpne.json",
        portal_url="https://data.seattle.gov/City-Administration/Customer-Service-Requests/5ngg-rpne",
        center_lat=47.6062,
        center_lng=-122.3321,
        bounds=(47.45, 47.75, -122.46, -122.22),
        select_fields=(
            "servicerequestnumber,webintakeservicerequests,departmentname,"
            "createddate,methodreceivedname,servicerequeststatusname,"
            "location,latitude,longitude,community_reporting_area"
        ),
        type_field="webintakeservicerequests",
        date_field="createddate",
        lat_field="latitude",
        lng_field="longitude",
        location_field="location",
        status_field="servicerequeststatusname",
        id_field="servicerequestnumber",
        department_field="departmentname",
        area_field="community_reporting_area",
        category_queries={
            "Pothole": ("Pothole",),
            "Flooding": ("Clogged Storm Drain",),
            "Obstruction": ("Overgrown Vegetation", "Snow and Ice", "Damaged Sidewalk"),
            "Poor Lighting": ("Streetlight Maintenance",),
        },
    ),
    "sf": CityConfig(
        key="sf",
        label="San Francisco, CA",
        source="sf-311",
        endpoint="https://data.sf.gov/resource/vw6y-z8j6.json",
        portal_url="https://data.sf.gov/City-Infrastructure/311-Cases/vw6y-z8j6",
        center_lat=37.7749,
        center_lng=-122.4194,
        bounds=(37.70, 37.84, -122.52, -122.35),
        select_fields=(
            "service_request_id,service_name,service_subtype,agency_responsible,"
            "requested_datetime,status_description,address,lat,long,neighborhoods_sffind_boundaries"
        ),
        type_field="service_name",
        date_field="requested_datetime",
        lat_field="lat",
        lng_field="long",
        location_field="address",
        status_field="status_description",
        id_field="service_request_id",
        department_field="agency_responsible",
        area_field="neighborhoods_sffind_boundaries",
        category_queries={
            "Pothole": ("Street Defect",),
            "Flooding": ("Sewer",),
            "Obstruction": ("Blocked Street and Sidewalk", "Tree Maintenance"),
            "Poor Lighting": ("Streetlights",),
        },
    ),
    "chicago": CityConfig(
        key="chicago",
        label="Chicago, IL",
        source="chicago-311",
        endpoint="https://data.cityofchicago.org/resource/v6vf-nfxy.json",
        portal_url="https://data.cityofchicago.org/Service-Requests/311-Service-Requests/v6vf-nfxy",
        center_lat=41.8781,
        center_lng=-87.6298,
        bounds=(41.64, 42.03, -87.95, -87.52),
        select_fields=(
            "sr_number,sr_type,owner_department,created_date,status,"
            "street_address,latitude,longitude,community_area"
        ),
        type_field="sr_type",
        date_field="created_date",
        lat_field="latitude",
        lng_field="longitude",
        location_field="street_address",
        status_field="status",
        id_field="sr_number",
        department_field="owner_department",
        area_field="community_area",
        category_queries={
            "Pothole": ("Pothole in Street Complaint", "Alley Pothole Complaint"),
            "Flooding": ("Sewer Cleaning Inspection Request",),
            "Obstruction": ("Tree Debris Clean-Up Request", "Tree Emergency"),
            "Poor Lighting": ("Street Light Out Complaint", "Alley Light Out Complaint"),
        },
    ),
    "nyc": CityConfig(
        key="nyc",
        label="New York City, NY",
        source="nyc-311",
        endpoint="https://data.cityofnewyork.us/resource/erm2-nwe9.json",
        portal_url="https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2010-to-Present/erm2-nwe9",
        center_lat=40.7128,
        center_lng=-74.0060,
        bounds=(40.49, 40.92, -74.26, -73.70),
        select_fields=(
            "unique_key,complaint_type,descriptor,agency_name,created_date,"
            "status,incident_address,street_name,intersection_street_1,intersection_street_2,"
            "latitude,longitude,borough"
        ),
        type_field="complaint_type",
        date_field="created_date",
        lat_field="latitude",
        lng_field="longitude",
        location_field="incident_address",
        status_field="status",
        id_field="unique_key",
        department_field="agency_name",
        area_field="borough",
        category_queries={
            "Pothole": ("Street Condition",),
            "Flooding": ("Sewer Maintenance", "Water Maintenance"),
            "Obstruction": ("Damaged Tree", "Blocked Driveway"),
            "Poor Lighting": ("Street Light Condition",),
        },
    ),
}

_CLOSED_STATUSES = {"closed", "completed", "resolved", "cancelled", "canceled"}


def list_supported_cities() -> list[dict[str, Any]]:
    return [
        {
            "key": cfg.key,
            "label": cfg.label,
            "source": cfg.source,
            "portalUrl": cfg.portal_url,
            "center": {"lat": cfg.center_lat, "lng": cfg.center_lng},
        }
        for cfg in CITIES.values()
    ]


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
    cleaned = re.sub(r",\s*virtual\b", "", raw, flags=re.IGNORECASE)
    cleaned = re.sub(r",\s*us\s*$", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r",\s*(SEATTLE,\s*WA|SAN FRANCISCO,\s*CA)", "", cleaned, flags=re.IGNORECASE)
    cleaned = " ".join(cleaned.strip().split())
    parts = cleaned.rsplit(" ", 1)
    if len(parts) == 2 and parts[1].isdigit() and len(parts[1]) == 5:
        cleaned = parts[0]
    titled = cleaned.title()
    titled = re.sub(r"\b(Ne|Nw|Se|Sw|Wa|Ca|Il|Ny)\b", lambda m: m.group(1).upper(), titled)
    titled = re.sub(r"(\d)(St|Nd|Rd|Th)\b", lambda m: f"{m.group(1)}{m.group(2).lower()}", titled)
    return titled[:200]


def _derive_severity(category: str, intake_type: str, status_name: str, age_days: float) -> str:
    if status_name.lower() in _CLOSED_STATUSES:
        return "Low"
    if "snow" in intake_type.lower() or "emergency" in intake_type.lower():
        return "High"
    if category == "Pothole":
        return "High" if age_days >= 3 else "Moderate"
    if category == "Flooding":
        return "High" if age_days <= 3 else "Moderate"
    if category == "Obstruction":
        return "Moderate"
    return "Low"


def normalize_city_record(
    record: dict[str, Any],
    city: CityConfig,
    category: str,
    now: datetime | None = None,
) -> dict[str, Any] | None:
    ref_id = str(record.get(city.id_field) or "").strip()
    if not ref_id:
        return None

    raw_loc = str(record.get(city.location_field) or "").strip()
    if not raw_loc and city.key == "nyc":
        s1 = str(record.get("intersection_street_1") or "").strip()
        s2 = str(record.get("intersection_street_2") or "").strip()
        raw_loc = f"{s1} & {s2}" if s1 and s2 else str(record.get("street_name") or "").strip()
    location = _format_location(raw_loc)
    if not location:
        return None

    try:
        lat = float(record[city.lat_field])
        lng = float(record[city.lng_field])
    except (KeyError, TypeError, ValueError):
        return None

    min_lat, max_lat, min_lng, max_lng = city.bounds
    if not (min_lat <= lat <= max_lat and min_lng <= lng <= max_lng):
        return None

    intake_type = str(record.get(city.type_field) or category).strip()
    descriptor = str(record.get("descriptor") or record.get("service_subtype") or "").strip()
    type_label = f"{intake_type} - {descriptor}" if descriptor and descriptor.lower() not in intake_type.lower() else intake_type

    status_name = str(record.get(city.status_field) or "Open").strip()
    status = "Resolved" if status_name.lower() in _CLOSED_STATUSES else "Active"
    department = str(record.get(city.department_field) or "").strip()
    area = str(record.get(city.area_field) or "").strip().title() if city.area_field else ""
    method = str(record.get("methodreceivedname") or "").strip()
    reported_at = _parse_iso_utc(record.get(city.date_field))

    ref_now = now or datetime.now(timezone.utc)
    try:
        dt = datetime.fromisoformat(reported_at)
        age_days = max(0.0, (ref_now - dt).total_seconds() / 86_400.0)
    except ValueError:
        age_days = 0.0

    severity = _derive_severity(category, intake_type, status_name, age_days)

    note_parts = [f"{city.label} 311 ({type_label}) · SR #{ref_id} · Status: {status_name}"]
    if area:
        note_parts.append(f"Area: {area}")
    if department:
        note_parts.append(f"Dept: {department}")
    if method:
        note_parts.append(f"Via: {method}")
    note = " | ".join(note_parts)[:1000]

    return {
        "id": f"{city.key}-{ref_id}",
        "location": location,
        "category": category,
        "severity": severity,
        "note": note,
        "reportedAt": reported_at,
        "confirmations": 1,
        "isDemo": False,
        "coords": {"lat": round(lat, 5), "lng": round(lng, 5)},
        "status": status,
        "source": city.source,
        "referenceId": ref_id,
    }


def fetch_city_hazards(
    city_key: str = "seattle",
    limit: int = 40,
    timeout: float = 15.0,
) -> list[dict[str, Any]]:
    cfg = CITIES.get(city_key.lower().strip())
    if cfg is None:
        supported = ", ".join(sorted(CITIES))
        raise ValueError(f"Unsupported city '{city_key}'. Choose one of: {supported}.")

    safe_limit = max(4, min(100, limit))
    per_category = max(1, (safe_limit + len(cfg.category_queries) - 1) // len(cfg.category_queries))
    now = datetime.now(timezone.utc)
    results: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    with httpx.Client(
        timeout=timeout,
        follow_redirects=True,
        headers={"User-Agent": "RoadSense-AI/0.6"},
    ) as client:
        for category, intake_types in cfg.category_queries.items():
            in_list = ",".join(f"'{t.replace(chr(39), chr(39) * 2)}'" for t in intake_types)
            params = {
                "$select": cfg.select_fields,
                "$where": (
                    f"{cfg.type_field} IN ({in_list}) "
                    f"AND {cfg.lat_field} IS NOT NULL AND {cfg.lng_field} IS NOT NULL"
                ),
                "$order": f"{cfg.date_field} DESC",
                "$limit": str(min(150, per_category * 4)),
            }
            resp = client.get(cfg.endpoint, params=params)
            resp.raise_for_status()
            payload = resp.json()
            if not isinstance(payload, list):
                raise ValueError(f"Unexpected response shape from {cfg.label} Open Data.")

            by_spot: dict[tuple[str, str], dict[str, Any]] = {}
            added = 0
            for raw in payload:
                if not isinstance(raw, dict):
                    continue
                item = normalize_city_record(raw, cfg, category, now=now)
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
