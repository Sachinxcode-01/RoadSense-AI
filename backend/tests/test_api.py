import base64
import io
import os
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

try:
    from fastapi.testclient import TestClient
    from PIL import Image
    from backend.app.civic_open_data import CITIES, normalize_city_record
    from backend.app.main import app
    from backend.app.seattle_open_data import normalize_seattle_record
    from backend.app.security import rate_limiter
except ImportError:
    TestClient = None  # type: ignore[assignment]
    Image = None  # type: ignore[assignment]
    CITIES = {}
    normalize_city_record = None  # type: ignore[assignment]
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
        self.assertEqual(health["version"], "0.6.0")
        self.assertEqual(health["storage"], "sqlite")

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

        with patch("backend.app.main.fetch_city_hazards", return_value=[normalized]):
            first = self.client.post("/api/hazards/sync?city=seattle&limit=4")
            self.assertEqual(first.status_code, 200)
            self.assertEqual(first.json()["inserted"], 1)
            self.assertEqual(first.json()["updated"], 0)

            second = self.client.post("/api/hazards/sync?city=seattle&limit=4")
            self.assertEqual(second.status_code, 200)
            self.assertEqual(second.json()["inserted"], 0)
            self.assertEqual(second.json()["updated"], 1)

        fetched = self.client.get("/api/hazards/seattle-26-99999999")
        self.assertEqual(fetched.status_code, 200)
        self.assertEqual(fetched.json()["referenceId"], "26-99999999")

    def test_multicity_radius_and_yolo_mock_inference(self) -> None:
        cities = self.client.get("/api/cities")
        self.assertEqual(cities.status_code, 200)
        keys = {c["key"] for c in cities.json()}
        self.assertEqual(keys, {"seattle", "sf", "chicago", "nyc"})

        self.assertEqual(self.client.post("/api/hazards/sync?city=atlantis").status_code, 422)

        assert normalize_city_record is not None
        sf_item = normalize_city_record(
            {
                "service_request_id": "2020001",
                "service_name": "Street Defect",
                "service_subtype": "pothole",
                "agency_responsible": "DPW",
                "requested_datetime": "2026-12-30T12:00:00.000",
                "status_description": "Open",
                "address": "298 LATHROP AVE, Virtual, SAN FRANCISCO, CA 94134, US",
                "lat": "37.7106",
                "long": "-122.3996",
                "neighborhoods_sffind_boundaries": "Little Hollywood",
            },
            CITIES["sf"],
            "Pothole",
        )
        self.assertIsNotNone(sf_item)
        assert sf_item is not None
        self.assertEqual(sf_item["source"], "sf-311")
        self.assertEqual(sf_item["location"], "298 Lathrop Ave")

        nyc_item = normalize_city_record(
            {
                "unique_key": "71635556",
                "complaint_type": "Street Condition",
                "descriptor": "Pothole",
                "agency_name": "DOT",
                "created_date": "2026-12-30T03:04:35.000",
                "status": "Open",
                "incident_address": "",
                "intersection_street_1": "48 STREET",
                "intersection_street_2": "MASPETH AVENUE",
                "latitude": "40.7231",
                "longitude": "-73.9213",
                "borough": "QUEENS",
            },
            CITIES["nyc"],
            "Pothole",
        )
        self.assertIsNotNone(nyc_item)
        assert nyc_item is not None
        self.assertEqual(nyc_item["source"], "nyc-311")
        self.assertEqual(nyc_item["location"], "48 Street & Maspeth Avenue")

        # Spatial radius filter validation and Haversine filtering on SQLite.
        self.assertEqual(self.client.get("/api/hazards?lat=47.61").status_code, 422)
        near = self.client.get("/api/hazards?lat=47.6062&lng=-122.3321&radiusKm=5")
        self.assertEqual(near.status_code, 200)
        near_items = near.json()
        self.assertGreater(len(near_items), 0)
        self.assertTrue(all(h["distanceKm"] <= 5.0 for h in near_items))

        # End-to-end mocked ultralytics YOLO bounding-box inference check.
        class _Scalar:
            def __init__(self, value: float) -> None:
                self._value = value

            def item(self) -> float:
                return self._value

        class _Coords:
            def __init__(self, values: list[float]) -> None:
                self._values = values

            def tolist(self) -> list[float]:
                return self._values

        class _FakeBox:
            cls = [_Scalar(0)]
            conf = [_Scalar(0.87)]
            xyxy = [_Coords([10.0, 20.0, 50.0, 60.0])]

        class _FakeResult:
            names = {0: "D40 pothole"}
            boxes = [_FakeBox()]

        class _FakeYOLO:
            def __init__(self, _path: str) -> None:
                pass

            def predict(self, **_kwargs: object) -> list[_FakeResult]:
                return [_FakeResult()]

        fake_mod = types.SimpleNamespace(YOLO=_FakeYOLO)
        assert Image is not None
        buf = io.BytesIO()
        Image.new("RGB", (100, 100), (120, 120, 120)).save(buf, format="PNG")
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")

        with tempfile.NamedTemporaryFile(suffix=".pt", delete=False) as tmp_model:
            model_path = tmp_model.name
        try:
            with patch.dict(sys.modules, {"ultralytics": fake_mod}):
                with patch.dict(os.environ, {"ROADSENSE_YOLO_MODEL": model_path}):
                    res = self.client.post(
                        "/api/hazards/analyze-photo",
                        json={"imageBase64": b64, "mimeType": "image/png"},
                    )
                    self.assertEqual(res.status_code, 200)
                    data = res.json()
                    self.assertEqual(data["provider"], "yolo")
                    self.assertEqual(data["category"], "Pothole")
                    self.assertEqual(data["severity"], "High")
                    self.assertEqual(len(data["detections"]), 1)
                    self.assertEqual(
                        data["detections"][0]["box"],
                        {"x": 0.1, "y": 0.2, "w": 0.4, "h": 0.4},
                    )
        finally:
            os.unlink(model_path)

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
