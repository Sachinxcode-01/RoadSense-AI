![RoadSense-AI Banner](assets/banner.jpg)

# RoadSense-AI

Pre-trip road hazard reporting and safety map built with React, TypeScript, Vite, and Leaflet/OpenStreetMap, paired with an optional FastAPI backend.

> **Safety notice:** RoadSense-AI is a pre-trip planning tool. Never interact with maps or forms while driving.

## What's Implemented

- **Multi-City Civic Open Data (`backend/app/civic_open_data.py` + `src/data/seattleHazards.json`):**
  - Preloaded with **40 real Seattle 311 road hazard reports** (`5ngg-rpne`), balanced across `Pothole`, `Flooding`, `Obstruction`, and `Poor Lighting`.
  - City selector + one-click **Sync live 311** supports **Seattle, WA**, **San Francisco, CA**, **Chicago, IL**, and **New York City, NY** (official free Socrata 311 APIs) in both standalone CORS mode and Connected API mode (`POST /api/hazards/sync?city=...`).
- **Pre-Trip Route Corridor Safety Check (`src/lib/route.ts`):**
  - Start → Destination planner using free OpenStreetMap Nominatim geocoding and OSRM driving routes, highlighting hazards inside a configurable `250 m` / `500 m` / `1 km` corridor with distance, ETA, and severity counts.
- **Frontend (`src/`):**
  - Interactive **Leaflet + OpenStreetMap** map with severity-colored pins, click-to-place reporting, and optional parked-mode geolocation ("Use my location").
  - Category, severity, **status (`Active`/`Resolved`)**, and search filtering, sorting (`Newest`, `Most confirmed`, `Highest severity`), synchronized list/map selection, formula-safe CSV export (including `Status`, `Source`, and `Reference ID`), and empty-state reset.
  - Confirmation toggle (prevents duplicate votes), relative timestamps, delete action for user-submitted reports, hash routing (`#home`, `#map`, etc.), and `localStorage` fallback persistence (`roadsense.hazards.v3`).
  - Accessible forms with `aria-invalid`/`aria-describedby` errors, `aria-pressed` filter/pin states, skip link, and `Escape` handling for the mobile menu.
- **Testing & CI:**
  - Vitest unit tests in [`src/lib/hazards.test.ts`](src/lib/hazards.test.ts).
  - GitHub Actions workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) running frontend (`npm ci`, `npm test`, `npm run build`) and backend (`unittest`) checks.
- **Optional Backend (`backend/`):**
  - FastAPI v0.6 service ([`backend/app/main.py`](backend/app/main.py)) with dual **SQLite / PostgreSQL+PostGIS** adapter ([`backend/app/db.py`](backend/app/db.py) via `DATABASE_URL` + [`backend/requirements-postgres.txt`](backend/requirements-postgres.txt)), spatial radius filtering (`lat`, `lng`, `radiusKm`), multi-city 311 sync ([`backend/app/civic_open_data.py`](backend/app/civic_open_data.py)), per-IP rate limiting + optional `ROADSENSE_ADMIN_TOKEN` guard ([`backend/app/security.py`](backend/app/security.py)), optional Resend/SMTP contact delivery ([`backend/app/email_service.py`](backend/app/email_service.py)), and in-memory photo hazard analysis ([`backend/app/hazard_analyzer.py`](backend/app/hazard_analyzer.py) — local **YOLO** `.pt` weights via `ROADSENSE_YOLO_MODEL`, **Gemini Vision** via `GEMINI_API_KEY`, or Pillow heuristic fallback).
  - YOLO verification CLI: `python backend/scripts/verify_yolo.py <model.pt> <photo.jpg>`.
  - Optional YOLO dependencies live in [`backend/requirements-yolo.txt`](backend/requirements-yolo.txt) so CI stays fast.
  - Reference PostgreSQL + PostGIS schema in [`backend/schema.sql`](backend/schema.sql).
- **Deployment Ready:**
  - Backend: [`backend/Dockerfile`](backend/Dockerfile) + [`render.yaml`](render.yaml) (persistent SQLite disk + health check).
  - Frontend: [`vercel.json`](vercel.json) (Vite build + security headers).

## Planned (Not Yet Implemented)

- PostgreSQL/PostGIS runtime adapter (schema SQL is included; default runtime uses SQLite).
- Multi-user accounts and Redis-backed distributed rate limiting.
- Trained YOLO/OpenCV detection model (photo endpoint currently uses Gemini Vision when `GEMINI_API_KEY` is set, or a local Pillow heuristic estimate).

## Quick Start (Frontend — Standalone Demo Mode)

```bash
npm ci
npm run dev
```

Other commands:

```bash
npm test       # Run Vitest unit tests
npm run build  # Type-check with tsc -b and build dist/
npm run preview
```

## Optional: Run With the FastAPI Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Then copy `.env.example` to `.env.local` in the repo root and uncomment:

```env
VITE_API_URL=http://localhost:8000
```

Restart `npm run dev`. When `VITE_API_URL` is unset, the app runs purely in browser standalone mode (`localStorage`) seeded with the real Seattle 311 snapshot and direct live sync. If the API is unreachable, it falls back to the real snapshot with a visible warning banner.

### API Endpoints

- `GET /api/health`
- `GET /api/stats`
- `GET /api/hazards` (supports `category`, `severity`, `status`, `search`, `sort`)
- `GET /api/hazards/{id}`
- `GET /api/hazards/export` (formula-safe CSV matching active filters)
- `POST /api/hazards` (rate-limited: 20/min/IP)
- `POST /api/hazards/sync` (pulls live Seattle 311 road hazard reports; 6/min/IP)
- `POST /api/hazards/analyze-photo` (JPEG/PNG/WebP base64 in-memory analysis; 15/min/IP)
- `PATCH /api/hazards/{id}` (edit report fields or toggle `Active`/`Resolved`)
- `POST /api/hazards/{id}/confirm` (`{ "action": "confirm" | "unconfirm" }`)
- `DELETE /api/hazards/{id}` (protected by `X-Admin-Token` when `ROADSENSE_ADMIN_TOKEN` is set)
- `POST /api/contact` (rate-limited: 10/min/IP; optional Resend/SMTP delivery)

### Deploy

- **Backend (Render / Docker):** Connect the repo using [`render.yaml`](render.yaml) (or build [`backend/Dockerfile`](backend/Dockerfile)), then set `CORS_ORIGINS`, optional `ROADSENSE_ADMIN_TOKEN`, `GEMINI_API_KEY`, and `RESEND_API_KEY` + `CONTACT_TO_EMAIL`.
- **Frontend (Vercel):** Connect the repo (uses [`vercel.json`](vercel.json)) and set `VITE_API_URL` to your deployed backend URL.

### Backend Tests

```bash
python -m unittest discover -s backend/tests
```

*(Requires `fastapi` and `httpx` installed in your Python environment; skipped otherwise.)*
