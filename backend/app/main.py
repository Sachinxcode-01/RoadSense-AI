import csv
import io
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

from .civic_open_data import CITIES, fetch_city_hazards, list_supported_cities
from .db import (
    get_connection,
    get_storage_name,
    haversine_km,
    init_db,
    is_postgres,
    row_to_hazard,
    upsert_hazards,
)
from .email_service import deliver_contact_email
from .hazard_analyzer import analyze_hazard_photo
from .security import enforce_rate_limit, require_admin_if_configured

HazardCategory = Literal["Pothole", "Flooding", "Obstruction", "Poor Lighting"]
HazardSeverity = Literal["Low", "Moderate", "High"]
HazardStatus = Literal["Active", "Resolved"]
SortBy = Literal["newest", "confirmations", "severity"]

SEVERITY_RANK = {"High": 3, "Moderate": 2, "Low": 1}


class LatLng(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class HazardCreate(BaseModel):
    location: str = Field(min_length=1, max_length=200)
    category: HazardCategory
    severity: HazardSeverity
    note: str = Field(default="No additional notes provided.", max_length=1000)
    coords: LatLng


class HazardUpdate(BaseModel):
    location: str | None = Field(default=None, min_length=1, max_length=200)
    category: HazardCategory | None = None
    severity: HazardSeverity | None = None
    note: str | None = Field(default=None, max_length=1000)
    status: HazardStatus | None = None


class ConfirmAction(BaseModel):
    action: Literal["confirm", "unconfirm"] = "confirm"


class ContactCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=200, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    message: str = Field(min_length=1, max_length=2000)


class PhotoAnalyzeRequest(BaseModel):
    imageBase64: str = Field(min_length=1, max_length=6_000_000)
    mimeType: Literal["image/jpeg", "image/png", "image/webp"]


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="RoadSense-AI API", version="0.6.0", lifespan=lifespan)

raw_origins = os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
)
cors_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-Admin-Token"],
)


def _csv_safe(value: object) -> str:
    text = str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


def _query_hazards(
    category: HazardCategory | None = None,
    severity: HazardSeverity | None = None,
    hazard_status: HazardStatus | None = None,
    search: str | None = None,
    sort: SortBy = "newest",
    lat: float | None = None,
    lng: float | None = None,
    radius_km: float | None = None,
) -> list[dict]:
    clauses: list[str] = []
    params: list[object] = []

    if category:
        clauses.append("category = ?")
        params.append(category)
    if severity:
        clauses.append("severity = ?")
        params.append(severity)
    if hazard_status:
        clauses.append("status = ?")
        params.append(hazard_status)
    if search and search.strip():
        like = f"%{search.strip().lower()}%"
        clauses.append("(LOWER(location) LIKE ? OR LOWER(category) LIKE ? OR LOWER(note) LIKE ?)")
        params.extend([like, like, like])

    use_postgis_radius = (
        is_postgres()
        and lat is not None
        and lng is not None
        and radius_km is not None
    )
    select_extra = ""
    if use_postgis_radius:
        select_extra = (
            ", ST_Distance(geom, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) / 1000.0 "
            "AS distance_km"
        )
        clauses.append(
            "ST_DWithin(geom, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)"
        )
        select_params: list[object] = [lng, lat]
        params.extend([lng, lat, radius_km * 1000.0])
    else:
        select_params = []

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(
            f"SELECT *{select_extra} FROM hazards {where} ORDER BY reported_at DESC",
            [*select_params, *params],
        ).fetchall()

    items = [row_to_hazard(row) for row in rows]
    if not use_postgis_radius and lat is not None and lng is not None and radius_km is not None:
        in_radius: list[dict] = []
        for item in items:
            dist = haversine_km(lat, lng, item["coords"]["lat"], item["coords"]["lng"])
            if dist <= radius_km:
                item["distanceKm"] = round(dist, 2)
                in_radius.append(item)
        items = in_radius

    if sort == "confirmations":
        items.sort(key=lambda h: h["confirmations"], reverse=True)
    elif sort == "severity":
        items.sort(key=lambda h: SEVERITY_RANK.get(h["severity"], 0), reverse=True)
    elif lat is not None and lng is not None and radius_km is not None:
        items.sort(key=lambda h: h.get("distanceKm", 0.0))
    return items


@app.get("/api/health")
def health() -> dict[str, object]:
    yolo_model = os.environ.get("ROADSENSE_YOLO_MODEL", "").strip()
    if yolo_model and os.path.isfile(yolo_model):
        photo_provider = "yolo"
    elif os.environ.get("GEMINI_API_KEY", "").strip():
        photo_provider = "gemini-vision"
    else:
        photo_provider = "local-heuristic"
    return {
        "status": "ok",
        "version": "0.6.0",
        "storage": get_storage_name(),
        "adminProtection": bool(os.environ.get("ROADSENSE_ADMIN_TOKEN", "").strip()),
        "photoAiProvider": photo_provider,
        "emailConfigured": bool(
            os.environ.get("CONTACT_TO_EMAIL", "").strip()
            and (
                os.environ.get("RESEND_API_KEY", "").strip()
                or os.environ.get("SMTP_HOST", "").strip()
            )
        ),
    }


@app.get("/api/cities")
def list_cities() -> list[dict]:
    return list_supported_cities()


@app.get("/api/stats")
def stats() -> dict:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM hazards").fetchall()
        contact_row = conn.execute("SELECT COUNT(*) AS cnt FROM contact_messages").fetchone()
        contact_count = int(contact_row["cnt"]) if contact_row else 0

    hazards = [row_to_hazard(row) for row in rows]
    by_category: dict[str, int] = {
        "Pothole": 0,
        "Flooding": 0,
        "Obstruction": 0,
        "Poor Lighting": 0,
    }
    high_count = 0
    moderate_count = 0
    low_count = 0
    active_count = 0
    resolved_count = 0
    total_confirmations = 0

    for h in hazards:
        by_category[h["category"]] = by_category.get(h["category"], 0) + 1
        total_confirmations += h["confirmations"]
        if h["severity"] == "High":
            high_count += 1
        elif h["severity"] == "Moderate":
            moderate_count += 1
        else:
            low_count += 1
        if h["status"] == "Resolved":
            resolved_count += 1
        else:
            active_count += 1

    top_category = (
        max(by_category.items(), key=lambda pair: pair[1])[0]
        if hazards
        else None
    )

    return {
        "total": len(hazards),
        "activeCount": active_count,
        "resolvedCount": resolved_count,
        "highCount": high_count,
        "moderateCount": moderate_count,
        "lowCount": low_count,
        "totalConfirmations": total_confirmations,
        "byCategory": by_category,
        "topCategory": top_category,
        "contactMessagesCount": contact_count,
    }


@app.get("/api/hazards")
def list_hazards(
    category: HazardCategory | None = Query(default=None),
    severity: HazardSeverity | None = Query(default=None),
    hazard_status: HazardStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=120),
    sort: SortBy = Query(default="newest"),
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
    radius_km: float | None = Query(default=None, alias="radiusKm", gt=0, le=500),
) -> list[dict]:
    if (lat is not None or lng is not None or radius_km is not None) and (
        lat is None or lng is None or radius_km is None
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="lat, lng, and radiusKm must all be provided together.",
        )
    return _query_hazards(
        category=category,
        severity=severity,
        hazard_status=hazard_status,
        search=search,
        sort=sort,
        lat=lat,
        lng=lng,
        radius_km=radius_km,
    )


@app.post("/api/hazards/sync")
def sync_hazards(
    request: Request,
    city: str = Query(default="seattle"),
    limit: int = Query(default=40, ge=4, le=100),
) -> dict:
    enforce_rate_limit(request, "sync", max_requests=10, window_seconds=60)
    city_key = city.lower().strip()
    if city_key not in CITIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported city '{city}'. Choose one of: {', '.join(sorted(CITIES))}.",
        )
    try:
        items = fetch_city_hazards(city_key=city_key, limit=limit)
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not fetch live 311 data for {CITIES[city_key].label}: {exc}",
        ) from exc

    inserted, updated = upsert_hazards(items)
    return {
        "city": city_key,
        "cityLabel": CITIES[city_key].label,
        "synced": len(items),
        "inserted": inserted,
        "updated": updated,
        "source": CITIES[city_key].source,
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/hazards/analyze-photo")
def analyze_photo(request: Request, payload: PhotoAnalyzeRequest) -> dict:
    enforce_rate_limit(request, "analyze-photo", max_requests=15, window_seconds=60)
    try:
        return analyze_hazard_photo(payload.imageBase64, payload.mimeType)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@app.get("/api/hazards/export")
def export_hazards_csv(
    category: HazardCategory | None = Query(default=None),
    severity: HazardSeverity | None = Query(default=None),
    hazard_status: HazardStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=120),
    sort: SortBy = Query(default="newest"),
) -> Response:
    hazards = _query_hazards(
        category=category,
        severity=severity,
        hazard_status=hazard_status,
        search=search,
        sort=sort,
    )
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "ID",
            "Location",
            "Category",
            "Severity",
            "Status",
            "Confirmations",
            "Latitude",
            "Longitude",
            "Reported At",
            "Note",
            "Source",
            "Reference ID",
        ]
    )
    for h in hazards:
        writer.writerow(
            [
                _csv_safe(h["id"]),
                _csv_safe(h["location"]),
                _csv_safe(h["category"]),
                _csv_safe(h["severity"]),
                _csv_safe(h["status"]),
                h["confirmations"],
                h["coords"]["lat"],
                h["coords"]["lng"],
                _csv_safe(h["reportedAt"]),
                _csv_safe(h["note"]),
                _csv_safe(h.get("source") or ("demo" if h["isDemo"] else "user")),
                _csv_safe(h.get("referenceId") or ""),
            ]
        )

    return Response(
        content=buffer.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="roadsense-hazards.csv"'},
    )


@app.get("/api/hazards/{hazard_id}")
def get_hazard(hazard_id: str) -> dict:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM hazards WHERE id = ?", (hazard_id,)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Hazard not found.")
    return row_to_hazard(row)


@app.post("/api/hazards", status_code=status.HTTP_201_CREATED)
def create_hazard(request: Request, payload: HazardCreate) -> dict:
    enforce_rate_limit(request, "create-hazard", max_requests=20, window_seconds=60)
    location = payload.location.strip()
    if not location:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Location must not be blank.",
        )

    hazard_id = str(uuid.uuid4())
    reported_at = datetime.now(timezone.utc).isoformat()
    note = payload.note.strip() or "No additional notes provided."

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO hazards (
                id, location, category, severity, note,
                reported_at, confirmations, is_demo, lat, lng, status, source, reference_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                hazard_id,
                location,
                payload.category,
                payload.severity,
                note,
                reported_at,
                1,
                0,
                payload.coords.lat,
                payload.coords.lng,
                "Active",
                "user",
                None,
            ),
        )
        row = conn.execute(
            "SELECT * FROM hazards WHERE id = ?", (hazard_id,)
        ).fetchone()
    return row_to_hazard(row)


@app.patch("/api/hazards/{hazard_id}")
def update_hazard(hazard_id: str, payload: HazardUpdate) -> dict:
    updates: list[str] = []
    params: list[object] = []

    if payload.location is not None:
        trimmed = payload.location.strip()
        if not trimmed:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Location must not be blank.",
            )
        updates.append("location = ?")
        params.append(trimmed)
    if payload.category is not None:
        updates.append("category = ?")
        params.append(payload.category)
    if payload.severity is not None:
        updates.append("severity = ?")
        params.append(payload.severity)
    if payload.note is not None:
        updates.append("note = ?")
        params.append(payload.note.strip() or "No additional notes provided.")
    if payload.status is not None:
        updates.append("status = ?")
        params.append(payload.status)

    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM hazards WHERE id = ?", (hazard_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Hazard not found.")
        params.append(hazard_id)
        conn.execute(
            f"UPDATE hazards SET {', '.join(updates)} WHERE id = ?",
            params,
        )
        updated = conn.execute(
            "SELECT * FROM hazards WHERE id = ?", (hazard_id,)
        ).fetchone()
    return row_to_hazard(updated)


@app.post("/api/hazards/{hazard_id}/confirm")
def update_confirmation(hazard_id: str, payload: ConfirmAction) -> dict:
    delta = 1 if payload.action == "confirm" else -1
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM hazards WHERE id = ?", (hazard_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Hazard not found.")
        next_count = max(0, row["confirmations"] + delta)
        conn.execute(
            "UPDATE hazards SET confirmations = ? WHERE id = ?",
            (next_count, hazard_id),
        )
        updated = conn.execute(
            "SELECT * FROM hazards WHERE id = ?", (hazard_id,)
        ).fetchone()
    return row_to_hazard(updated)


@app.delete("/api/hazards/{hazard_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_hazard(request: Request, hazard_id: str) -> None:
    require_admin_if_configured(request)
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM hazards WHERE id = ?", (hazard_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Hazard not found.")


@app.post("/api/contact", status_code=status.HTTP_201_CREATED)
def submit_contact(request: Request, payload: ContactCreate) -> dict[str, str]:
    enforce_rate_limit(request, "contact", max_requests=10, window_seconds=60)
    message_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    clean_name = payload.name.strip()
    clean_email = payload.email.strip()
    clean_message = payload.message.strip()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO contact_messages (id, name, email, message, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (message_id, clean_name, clean_email, clean_message, created_at),
        )
    delivery = deliver_contact_email(
        message_id=message_id,
        name=clean_name,
        email=clean_email,
        message=clean_message,
    )
    return {"id": message_id, "status": "received", "delivery": delivery}
