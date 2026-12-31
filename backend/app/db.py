import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

DEFAULT_DB_PATH = str(Path(__file__).resolve().parent.parent / "roadsense.db")


def get_db_path() -> str:
    return os.environ.get("ROADSENSE_DB_PATH", DEFAULT_DB_PATH)


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _iso_minutes_ago(minutes: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(minutes=minutes)).isoformat()


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS hazards (
                id TEXT PRIMARY KEY,
                location TEXT NOT NULL,
                category TEXT NOT NULL,
                severity TEXT NOT NULL,
                note TEXT NOT NULL,
                reported_at TEXT NOT NULL,
                confirmations INTEGER NOT NULL,
                is_demo INTEGER NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'Active'
            )
            """
        )

        # Idempotent migration for existing SQLite databases created before status existed.
        cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(hazards)").fetchall()
        }
        if "status" not in cols:
            conn.execute(
                "ALTER TABLE hazards ADD COLUMN status TEXT NOT NULL DEFAULT 'Active'"
            )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS contact_messages (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )

        count = conn.execute("SELECT COUNT(*) FROM hazards").fetchone()[0]
        if count == 0:
            seed_rows = [
                (
                    "demo-1",
                    "Oakwood Ave & 4th St (Northbound)",
                    "Pothole",
                    "High",
                    "Deep pothole in the right lane near the crosswalk.",
                    _iso_minutes_ago(25),
                    4,
                    1,
                    47.6115,
                    -122.3418,
                    "Active",
                ),
                (
                    "demo-2",
                    "Riverfront Underpass, Exit 12",
                    "Flooding",
                    "Moderate",
                    "Standing water covering the outer lane after rain.",
                    _iso_minutes_ago(60),
                    3,
                    1,
                    47.6012,
                    -122.3264,
                    "Active",
                ),
                (
                    "demo-3",
                    "Maple Blvd near Central Park",
                    "Obstruction",
                    "Moderate",
                    "Fallen tree branch partially blocking the shoulder.",
                    _iso_minutes_ago(120),
                    2,
                    1,
                    47.6168,
                    -122.3205,
                    "Active",
                ),
                (
                    "demo-4",
                    "Industrial Pkwy, Mile 3",
                    "Poor Lighting",
                    "Low",
                    "Two consecutive streetlights out along the curve.",
                    _iso_minutes_ago(240),
                    1,
                    1,
                    47.5965,
                    -122.3372,
                    "Active",
                ),
            ]
            conn.executemany(
                """
                INSERT INTO hazards (
                    id, location, category, severity, note,
                    reported_at, confirmations, is_demo, lat, lng, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_rows,
            )


def row_to_hazard(row: sqlite3.Row) -> dict[str, Any]:
    keys = row.keys()
    return {
        "id": row["id"],
        "location": row["location"],
        "category": row["category"],
        "severity": row["severity"],
        "note": row["note"],
        "reportedAt": row["reported_at"],
        "confirmations": row["confirmations"],
        "isDemo": bool(row["is_demo"]),
        "coords": {"lat": row["lat"], "lng": row["lng"]},
        "status": row["status"] if "status" in keys and row["status"] else "Active",
    }
