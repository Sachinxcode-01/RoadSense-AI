import os
import tempfile
import unittest

try:
    from fastapi.testclient import TestClient
    from backend.app.main import app
except ImportError:
    TestClient = None  # type: ignore[assignment]
    app = None


@unittest.skipIf(TestClient is None, "fastapi/httpx not installed")
class RoadSenseApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        os.environ["ROADSENSE_DB_PATH"] = os.path.join(self.tmpdir.name, "test.db")
        self.client_ctx = TestClient(app)
        self.client = self.client_ctx.__enter__()

    def tearDown(self) -> None:
        self.client_ctx.__exit__(None, None, None)
        self.tmpdir.cleanup()
        os.environ.pop("ROADSENSE_DB_PATH", None)

    def test_health_and_crud_lifecycle(self) -> None:
        self.assertEqual(self.client.get("/api/health").json(), {"status": "ok"})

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

        confirmed = self.client.post(
            f"/api/hazards/{hazard_id}/confirm", json={"action": "confirm"}
        )
        self.assertEqual(confirmed.status_code, 200)
        self.assertEqual(confirmed.json()["confirmations"], 2)

        unconfirmed = self.client.post(
            f"/api/hazards/{hazard_id}/confirm", json={"action": "unconfirm"}
        )
        self.assertEqual(unconfirmed.json()["confirmations"], 1)

        deleted = self.client.delete(f"/api/hazards/{hazard_id}")
        self.assertEqual(deleted.status_code, 204)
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


if __name__ == "__main__":
    unittest.main()
