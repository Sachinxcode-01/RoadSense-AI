from __future__ import annotations

import json
import math
import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

DEFAULT_DB_PATH = str(Path(__file__).resolve().parent.parent / "roadsense.db")
SEATTLE_SNAPSHOT_PATH = (
    Path(__file__).resolve().parent.parent.parent / "src" / "data" / "seattleHazards.json"
)
SCHEMA_SQL_PATH = Path(__file__).resolve().parent.parent / "schema.sql"


def get_database_url() -> str:
    return os.environ.get("DATABASE_URL", "").strip()


def is_postgres() -> bool:
    url = get_database_url().lower()
    return url.startswith("postgres://") or url.startswith("postgresql://")


def get_storage_name() -> str:
    return "postgres" if is_postgres() else "sqlite"


def get_db_path() -> str:
    return os.environ.get("ROADSENSE_DB_PATH", DEFAULT_DB_PATH)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    radius = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2) ** 2
    )
    return 2 * radius * math.asin(min(1.0, math.sqrt(a)))


class _DbCursorAdapter:
    """Normalizes placeholder syntax (? vs %s) across SQLite and psycopg2."""

    def __init__(self, conn: Any, postgres: bool) -> None:
        self._conn = conn
        self._postgres = postgres

    def execute(self, sql: str, params: tuple[Any, ...] | list[Any] = ()) -> Any:
        if self._postgres:
            import psycopg2.extras  # type: ignore[import-not-found]

            cur = self._conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
            cur.execute(sql.replace("?", "%s"), tuple(params))
            return cur
        return self._conn.execute(sql, tuple(params))

    def executemany(self, sql: str, seq: list[tuple[Any, ...]]) -> Any:
        if self._postgres:
            cur = self._conn.cursor()
            cur.executemany(sql.replace("?", "%s"), seq)
            return cur
        return self._conn.executemany(sql, seq)


@contextmanager
def get_connection() -> Iterator[_DbCursorAdapter]:
    if is_postgres():
        import psycopg2  # type: ignore[import-not-found]

        conn = psycopg2.connect(get_database_url())
        try:
            yield _DbCursorAdapter(conn, postgres=True)
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
        return

    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    try:
        yield _DbCursorAdapter(conn, postgres=False)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _iso_minutes_ago(minutes: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(minutes=minutes)).isoformat()


def _load_seed_rows() -> list[tuple[Any, ...]]:
    if SEATTLE_SNAPSHOT_PATH.is_file():
        try:
            data = json.loads(SEATTLE_SNAPSHOT_PATH.read_text(encoding="utf-8"))
            if isinstance(data, list) and data:
                return [
                    (
                        item["id"],
                        item["location"],
                        item["category"],
                        item["severity"],
                        item["note"],
                        item["reportedAt"],
                        int(item.get("confirmations", 1)),
                        bool(item.get("isDemo", False)) if is_postgres() else (1 if item.get("isDemo", False) else 0),
                        float(item["coords"]["lat"]),
                        float(item["coords"]["lng"]),
                        item.get("status", "Active"),
                        item.get("source", "seattle-311"),
                        item.get("referenceId"),
                    )
                    for item in data
                ]
        except (OSError, KeyError, TypeError, ValueError):
            pass

    demo_flag: Any = True if is_postgres() else 1
    return [
        (
            "demo-1",
            "Oakwood Ave & 4th St (Northbound)",
            "Pothole",
            "High",
            "Deep pothole in the right lane near the crosswalk.",
            _iso_minutes_ago(25),
            4,
            demo_flag,
            47.6115,
            -122.3418,
            "Active",
            "demo",
            None,
        ),
        (
            "demo-2",
            "Riverfront Underpass, Exit 12",
            "Flooding",
            "Moderate",
            "Standing water covering the outer lane after rain.",
            _iso_minutes_ago(60),
            3,
            demo_flag,
            47.6012,
            -122.3264,
            "Active",
            "demo",
            None,
        ),
        (
            "demo-3",
            "Maple Blvd near Central Park",
            "Obstruction",
            "Moderate",
            "Fallen tree branch partially blocking the shoulder.",
            _iso_minutes_ago(120),
            2,
            demo_flag,
            47.6168,
            -122.3205,
            "Active",
            "demo",
            None,
        ),
        (
            "demo-4",
            "Industrial Pkwy, Mile 3",
            "Poor Lighting",
            "Low",
            "Two consecutive streetlights out along the curve.",
            _iso_minutes_ago(240),
            1,
            demo_flag,
            47.5965,
            -122.3372,
            "Active",
            "demo",
            None,
        ),
    ]


def init_db() -> None:
    if is_postgres():
        with get_connection() as conn:
            if SCHEMA_SQL_PATH.is_file():
                conn.execute(SCHEMA_SQL_PATH.read_text(encoding="utf-8"))
            count_row = conn.execute("SELECT COUNT(*) AS cnt FROM hazards").fetchone()
            count = int(count_row["cnt"]) if count_row else 0
            if count == 0:
                conn.executemany(
                    """
                    INSERT INTO hazards (
                        id, location, category, severity, note,
                        reported_at, confirmations, is_demo, lat, lng,
                        status, source, reference_id
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT (id) DO NOTHING
                    """,
                    _load_seed_rows(),
                )
        return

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
                status TEXT NOT NULL DEFAULT 'Active',
                source TEXT NOT NULL DEFAULT 'user',
                reference_id TEXT
            )
            """
        )

        # Idempotent migrations for existing SQLite databases.
        cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(hazards)").fetchall()
        }
        if "status" not in cols:
            conn.execute(
                "ALTER TABLE hazards ADD COLUMN status TEXT NOT NULL DEFAULT 'Active'"
            )
        if "source" not in cols:
            conn.execute(
                "ALTER TABLE hazards ADD COLUMN source TEXT NOT NULL DEFAULT 'user'"
            )
            conn.execute(
                "UPDATE hazards SET source = 'demo' WHERE is_demo = 1"
            )
        if "reference_id" not in cols:
            conn.execute("ALTER TABLE hazards ADD COLUMN reference_id TEXT")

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
            conn.executemany(
                """
                INSERT INTO hazards (
                    id, location, category, severity, note,
                    reported_at, confirmations, is_demo, lat, lng,
                    status, source, reference_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                _load_seed_rows(),
            )


def upsert_hazards(items: list[dict[str, Any]]) -> tuple[int, int]:
    """Insert new synced hazards or refresh existing ones without touching user reports."""
    inserted = 0
    updated = 0
    demo_val_for = lambda item: (
        bool(item.get("isDemo", False))
        if is_postgres()
        else (1 if item.get("isDemo", False) else 0)
    )
    with get_connection() as conn:
        for item in items:
            existing = conn.execute(
                "SELECT confirmations, status FROM hazards WHERE id = ?",
                (item["id"],),
            ).fetchone()
            if existing is None:
                conn.execute(
                    """
                    INSERT INTO hazards (
                        id, location, category, severity, note,
                        reported_at, confirmations, is_demo, lat, lng,
                        status, source, reference_id
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item["id"],
                        item["location"],
                        item["category"],
                        item["severity"],
                        item["note"],
                        item["reportedAt"],
                        int(item.get("confirmations", 1)),
                        demo_val_for(item),
                        float(item["coords"]["lat"]),
                        float(item["coords"]["lng"]),
                        item.get("status", "Active"),
                        item.get("source", "seattle-311"),
                        item.get("referenceId"),
                    ),
                )
                inserted += 1
            else:
                next_confirmations = max(
                    int(existing["confirmations"]),
                    int(item.get("confirmations", 1)),
                )
                conn.execute(
                    """
                    UPDATE hazards
                    SET location = ?, category = ?, severity = ?, note = ?,
                        reported_at = ?, confirmations = ?, lat = ?, lng = ?,
                        status = ?, source = ?, reference_id = ?
                    WHERE id = ?
                    """,
                    (
                        item["location"],
                        item["category"],
                        item["severity"],
                        item["note"],
                        item["reportedAt"],
                        next_confirmations,
                        float(item["coords"]["lat"]),
                        float(item["coords"]["lng"]),
                        item.get("status", "Active"),
                        item.get("source", "seattle-311"),
                        item.get("referenceId"),
                        item["id"],
                    ),
                )
                updated += 1
    return inserted, updated


def row_to_hazard(row: Any) -> dict[str, Any]:
    keys = row.keys()
    reported_raw = row["reported_at"]
    reported_iso = (
        reported_raw.isoformat()
        if hasattr(reported_raw, "isoformat")
        else str(reported_raw)
    )
    source = (
        row["source"]
        if "source" in keys and row["source"]
        else ("demo" if row["is_demo"] else "user")
    )
    reference_id = row["reference_id"] if "reference_id" in keys else None
    result: dict[str, Any] = {
        "id": row["id"],
        "location": row["location"],
        "category": row["category"],
        "severity": row["severity"],
        "note": row["note"],
        "reportedAt": reported_iso,
        "confirmations": int(row["confirmations"]),
        "isDemo": bool(row["is_demo"]),
        "coords": {"lat": float(row["lat"]), "lng": float(row["lng"])},
        "status": row["status"] if "status" in keys and row["status"] else "Active",
        "source": source,
    }
    if reference_id:
        result["referenceId"] = reference_id
    if "distance_km" in keys and row["distance_km"] is not None:
        result["distanceKm"] = round(float(row["distance_km"]), 2)
    return result
