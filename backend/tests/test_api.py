import base64
import io
import os
import tempfile
import unittest
from unittest.mock import patch

try:
    from fastapi.testclient import TestClient
    from PIL import Image
    from backend.app.main import app
    from backend.app.seattle_open_data import normalize_seattle_record
    from backend.app.security import rate_limiter
except ImportError:
    TestClient = None  # type: ignore[assignment]
    Image = None  # type: ignore[assignment]
    app = None
    normalize_seattle_record = None  # type: ignore[assignment]
    rate_limiter = None  # type: ignore[assignment]


@unittest.skipIf(TestClient is None, "fastapi/httpx not installed")
class RoadSenseApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        os.environ["ROADSENSE_DB_PATH"] = os.path.join(self.tmpdir.name, "test.db")
        if rate_limiter is not None:
            rate_limiter.reset()
        self.client_ctx = TestClient(app)
        self.client = self.client_ctx.__enter__()

    def tearDown(self) -> None:
        self.client_ctx.__exit__(None, None, None)
        self.tmpdir.cleanup()
        os.environ.pop("ROADSENSE_DB_PATH", None)
        os.environ.pop("ROADSENSE_ADMIN_TOKEN", None)
        os.environ.pop("GEMINI_API_KEY", None)
        if rate_limiter is not None:
            rate_limiter.reset()

    def test_health_and_crud_lifecycle(self) -> None:
        health = self.client.get("/api/health").json()
        self.assertEqual(health["status"], "ok")
        self.assertEqual(health["version"], "0.5.0")

        initial = self.client.get("/api/hazards")
        self.assertEqual(initial.status_code, 200)
        self.assertGreaterEqual(len(initial.json()), 4)

        created = self.client.post(
            "/api/hazards",
            json={
                "location": "Pine St & 2nd Ave",
                "category": "Pothole",
                "severity": "High",
                "note": "Deep hole near bus stop.",
                "coords": {"lat": 47.61, "lng": -122.33},
            },
        )
        self.assertEqual(created.status_code, 201)
        hazard_id = created.json()["id"]
        self.assertEqual(created.json()["confirmations"], 1)
        self.assertEqual(created.json()["status"], "Active")

        fetched = self.client.get(f"/api/hazards/{hazard_id}")
        self.assertEqual(fetched.status_code, 200)
        self.assertEqual(fetched.json()["location"], "Pine St & 2nd Ave")

        patched = self.client.patch(
            f"/api/hazards/{hazard_id}",
            json={"status": "Resolved", "severity": "Low"},
        )
        self.assertEqual(patched.status_code, 200)
        self.assertEqual(patched.json()["status"], "Resolved")
        self.assertEqual(patched.json()["severity"], "Low")

        resolved_list = self.client.get("/api/hazards?status=Resolved")
        self.assertEqual(resolved_list.status_code, 200)
        self.assertEqual(len(resolved_list.json()), 1)

        stats = self.client.get("/api/stats").json()
        self.assertEqual(stats["resolvedCount"], 1)
        self.assertGreaterEqual(stats["total"], 5)

        confirmed = self.client.post(
            f"/api/hazards/{hazard_id}/confirm", json={"action": "confirm"}
        )
        self.assertEqual(confirmed.status_code, 200)
        self.assertEqual(confirmed.json()["confirmations"], 2)

        unconfirmed = self.client.post(
            f"/api/hazards/{hazard_id}/confirm", json={"action": "unconfirm"}
        )
        self.assertEqual(unconfirmed.json()["confirmations"], 1)

        exported = self.client.get("/api/hazards/export?category=Pothole")
        self.assertEqual(exported.status_code, 200)
        self.assertIn("text/csv", exported.headers["content-type"])
        self.assertIn("Pine St & 2nd Ave", exported.text)

        deleted = self.client.delete(f"/api/hazards/{hazard_id}")
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(self.client.get(f"/api/hazards/{hazard_id}").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/hazards/{hazard_id}").status_code, 404)

    def test_validation_and_contact(self) -> None:
        bad = self.client.post(
            "/api/hazards",
            json={
                "location": "   ",
                "category": "Pothole",
                "severity": "Low",
                "coords": {"lat": 47.61, "lng": -122.33},
            },
        )
        self.assertEqual(bad.status_code, 422)

        ok_contact = self.client.post(
            "/api/contact",
            json={
                "name": "Ada",
                "email": "ada@example.com",
                "message": "Helpful map!",
            },
        )
        self.assertEqual(ok_contact.status_code, 201)
        self.assertEqual(ok_contact.json()["status"], "received")

        stats = self.client.get("/api/stats").json()
        self.assertEqual(stats["contactMessagesCount"], 1)

    def test_seattle_normalization_and_sync_endpoint(self) -> None:
        normalized = normalize_seattle_record(
            {
                "servicerequestnumber": "26-99999999",
                "webintakeservicerequests": "Pothole",
                "departmentname": "SDOT",
                "createddate": "2026-12-30T10:00:00.000",
                "methodreceivedname": "Find It Fix It Apps",
                "servicerequeststatusname": "Open",
                "location": "1135 NW 46TH ST, SEATTLE, WA 98107",
                "latitude": "47.66204",
                "longitude": "-122.37291",
                "community_reporting_area": "BALLARD",
            },
            "Pothole",
        )
        self.assertIsNotNone(normalized)
        assert normalized is not None
        self.assertEqual(normalized["location"], "1135 NW 46th St")
        self.assertEqual(normalized["source"], "seattle-311")
        self.assertEqual(normalized["status"], "Active")

        bad_coords = normalize_seattle_record(
            {
                "servicerequestnumber": "26-00000001",
                "location": "Nowhere St",
                "latitude": "0",
                "longitude": "0",
            },
            "Pothole",
        )
        self.assertIsNone(bad_coords)

        with patch("backend.app.main.fetch_seattle_hazards", return_value=[normalized]):
            first = self.client.post("/api/hazards/sync?limit=4")
            self.assertEqual(first.status_code, 200)
            self.assertEqual(first.json()["inserted"], 1)
            self.assertEqual(first.json()["updated"], 0)

            second = self.client.post("/api/hazards/sync?limit=4")
            self.assertEqual(second.status_code, 200)
            self.assertEqual(second.json()["inserted"], 0)
            self.assertEqual(second.json()["updated"], 1)

        fetched = self.client.get("/api/hazards/seattle-26-99999999")
        self.assertEqual(fetched.status_code, 200)
        self.assertEqual(fetched.json()["referenceId"], "26-99999999")

    def test_admin_guard_rate_limit_and_photo_analysis(self) -> None:
        created = self.client.post(
            "/api/hazards",
            json={
                "location": "Admin Check St",
                "category": "Pothole",
                "severity": "Low",
                "coords": {"lat": 47.61, "lng": -122.33},
            },
        )
        self.assertEqual(created.status_code, 201)
        hid = created.json()["id"]

        os.environ["ROADSENSE_ADMIN_TOKEN"] = "top-secret-token"
        self.assertEqual(self.client.delete(f"/api/hazards/{hid}").status_code, 403)
        self.assertEqual(
            self.client.delete(
                f"/api/hazards/{hid}",
                headers={"X-Admin-Token": "wrong"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(
                f"/api/hazards/{hid}",
                headers={"X-Admin-Token": "top-secret-token"},
            ).status_code,
            204,
        )

        # Rate limiter triggers 429 on repeated contact submissions (>10/min).
        statuses = [
            self.client.post(
                "/api/contact",
                json={"name": "A", "email": "a@example.com", "message": "hi"},
            ).status_code
            for _ in range(11)
        ]
        self.assertEqual(statuses[-1], 429)

        # Reject invalid non-image payload.
        bad_img = self.client.post(
            "/api/hazards/analyze-photo",
            json={"imageBase64": base64.b64encode(b"not-an-image").decode(), "mimeType": "image/png"},
        )
        self.assertEqual(bad_img.status_code, 422)

        # Analyze a real dark PNG via local heuristic fallback.
        assert Image is not None
        buf = io.BytesIO()
        Image.new("RGB", (64, 64), (10, 12, 18)).save(buf, format="PNG")
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        res = self.client.post(
            "/api/hazards/analyze-photo",
            json={"imageBase64": b64, "mimeType": "image/png"},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["provider"], "local-heuristic")
        self.assertEqual(body["category"], "Poor Lighting")
        self.assertEqual(body["detections"], [])

        # Verify YOLO class mapping and bounding-box route contract.
        from backend.app.hazard_analyzer import _map_yolo_label

        self.assertEqual(_map_yolo_label("D40 pothole"), ("Pothole", "High"))
        self.assertEqual(_map_yolo_label("standing_water"), ("Flooding", "High"))
        self.assertEqual(_map_yolo_label("fallen_branch"), ("Obstruction", "Moderate"))
        self.assertEqual(_map_yolo_label("streetlight_out"), ("Poor Lighting", "Moderate"))


if __name__ == "__main__":
    unittest.main()
