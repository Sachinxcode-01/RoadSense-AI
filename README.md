![RoadSense-AI Banner](assets/banner.jpg)

# RoadSense-AI

Pre-trip road hazard reporting and safety map built with React, TypeScript, Vite, and Leaflet/OpenStreetMap, paired with an optional FastAPI backend.

> **Safety notice:** RoadSense-AI is a pre-trip planning tool. Never interact with maps or forms while driving.

## What's Implemented

- **Frontend (`src/`):**
  - Interactive **Leaflet + OpenStreetMap** map with severity-colored pins, click-to-place reporting, and optional parked-mode geolocation ("Use my location").
  - Category & severity filtering, sorting (`Newest`, `Most confirmed`, `Highest severity`), synchronized list/map selection, and empty-state reset.
  - Confirmation toggle (prevents duplicate votes), relative timestamps, delete action for user-submitted reports, hash routing (`#home`, `#map`, etc.), and `localStorage` fallback persistence (`roadsense.hazards.v2`).
  - Accessible forms with `aria-invalid`/`aria-describedby` errors, `aria-pressed` filter/pin states, skip link, and `Escape` handling for the mobile menu.
- **Testing & CI:**
  - Vitest unit tests in [`src/lib/hazards.test.ts`](src/lib/hazards.test.ts).
  - GitHub Actions workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) running `npm ci`, `npm test`, and `npm run build`.
- **Optional Backend (`backend/`):**
  - FastAPI service ([`backend/app/main.py`](backend/app/main.py)) with SQLite local storage by default (`ROADSENSE_DB_PATH`) and endpoints for health, hazard CRUD, confirmation toggle, and contact feedback.
  - Reference PostgreSQL + PostGIS schema in [`backend/schema.sql`](backend/schema.sql).

## Planned (Not Yet Implemented)

- PostgreSQL/PostGIS runtime adapter (schema SQL is included; default runtime uses SQLite).
- Auth, rate limiting, and moderation for public multi-user deployments.
- Email delivery (SMTP/Resend) for `/api/contact` (currently stored in DB).
- YOLO / OpenCV photo-based hazard detection service.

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

Restart `npm run dev`. When `VITE_API_URL` is unset, the app runs purely in browser Demo Mode (`localStorage`). If the API is unreachable, it falls back to demo data with a visible warning banner.

### API Endpoints

- `GET /api/health`
- `GET /api/hazards`
- `POST /api/hazards`
- `POST /api/hazards/{id}/confirm` (`{ "action": "confirm" | "unconfirm" }`)
- `DELETE /api/hazards/{id}`
- `POST /api/contact`

### Backend Tests

```bash
python -m unittest discover -s backend/tests
```

*(Requires `fastapi` and `httpx` installed in your Python environment; skipped otherwise.)*
