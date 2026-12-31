-- Reference PostgreSQL + PostGIS schema for production deployments.
-- Local development defaults to SQLite (see backend/app/db.py).

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS hazards (
  id TEXT PRIMARY KEY,
  location TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Pothole', 'Flooding', 'Obstruction', 'Poor Lighting')),
  severity TEXT NOT NULL CHECK (severity IN ('Low', 'Moderate', 'High')),
  note TEXT NOT NULL DEFAULT '',
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmations INTEGER NOT NULL DEFAULT 1 CHECK (confirmations >= 0),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Resolved')),
  source TEXT NOT NULL DEFAULT 'user',
  reference_id TEXT,
  geom GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
  ) STORED
);

CREATE INDEX IF NOT EXISTS idx_hazards_geom ON hazards USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_hazards_reported_at ON hazards (reported_at DESC);

CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
