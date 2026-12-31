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
        health = self.client.get("/api/health").json()
        self.assertEqual(health["status"], "ok")
        self.assertEqual(health["version"], "0.3.0")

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


if __name__ == "__main__":
    unittest.main()
