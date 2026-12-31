import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .db import get_connection, init_db, row_to_hazard

HazardCategory = Literal["Pothole", "Flooding", "Obstruction", "Poor Lighting"]
HazardSeverity = Literal["Low", "Moderate", "High"]


class LatLng(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class HazardCreate(BaseModel):
    location: str = Field(min_length=1, max_length=200)
    category: HazardCategory
    severity: HazardSeverity
    note: str = Field(default="No additional notes provided.", max_length=1000)
    coords: LatLng


class ConfirmAction(BaseModel):
    action: Literal["confirm", "unconfirm"] = "confirm"


class ContactCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=200, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    message: str = Field(min_length=1, max_length=2000)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="RoadSense-AI API", version="0.2.0", lifespan=lifespan)

raw_origins = os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
cors_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/hazards")
def list_hazards() -> list[dict]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM hazards ORDER BY reported_at DESC"
        ).fetchall()
    return [row_to_hazard(row) for row in rows]


@app.post("/api/hazards", status_code=status.HTTP_201_CREATED)
def create_hazard(payload: HazardCreate) -> dict:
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
                reported_at, confirmations, is_demo, lat, lng
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
            ),
        )
        row = conn.execute(
            "SELECT * FROM hazards WHERE id = ?", (hazard_id,)
        ).fetchone()
    return row_to_hazard(row)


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
def delete_hazard(hazard_id: str) -> None:
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM hazards WHERE id = ?", (hazard_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Hazard not found.")


@app.post("/api/contact", status_code=status.HTTP_201_CREATED)
def submit_contact(payload: ContactCreate) -> dict[str, str]:
    # shortcut: stores messages locally instead of sending email; wire SMTP/Resend in production.
    message_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO contact_messages (id, name, email, message, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                message_id,
                payload.name.strip(),
                payload.email.strip(),
                payload.message.strip(),
                created_at,
            ),
        )
    return {"id": message_id, "status": "received"}
