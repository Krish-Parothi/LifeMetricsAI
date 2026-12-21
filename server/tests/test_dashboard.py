from pathlib import Path

from fastapi.testclient import TestClient

from server.app import create_app
from server.config import Settings


def _client(tmp_path: Path) -> TestClient:
    app = create_app(Settings(environment="test", db_path=tmp_path / "dashboard.db"))
    return TestClient(app)


def test_dashboard_and_analytics_aggregate(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        # Day 1: 2026-12-20 attended + custom habit (+10)
        client.patch(
            "/api/v1/workouts/2026-12-20",
            json={"gym_status": "attended", "warmup_done": True},
        )
        client.post(
            "/api/v1/points/2026-12-20/events",
            json={"slug": "cold_shower"},
        )

        # Day 2: 2026-12-21 full dashboard check
        dash = client.get("/api/v1/dashboard/2026-12-21")
        assert dash.status_code == 200
        payload = dash.json()
        assert payload["log_date"] == "2026-12-21"
        assert payload["gym_streak"] >= 1
        assert payload["clean_streak"] >= 1
        assert len(payload["splits"]) == 7
        assert len(payload["rules"]) >= 10

        # Analytics trend for 7 days ending 2026-12-21
        analytics = client.get("/api/v1/analytics?end_date=2026-12-21&days=7")
        assert analytics.status_code == 200
        a = analytics.json()
        assert len(a["trend"]) == 7
        assert a["trend"][-2]["log_date"] == "2026-12-20"
        assert a["trend"][-2]["gym_status"] == "attended"
        assert len(a["recent_events"]) == 1
        assert a["recent_events"][0]["slug"] == "cold_shower"


def test_custom_point_rule_creation_and_editing(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        created = client.post(
            "/api/v1/points/rules",
            json={
                "title": "Evening Mobility 15m",
                "description": "Extra stretching before bed",
                "category": "habit",
                "points": 12,
            },
        )
        assert created.status_code == 201
        rule = created.json()
        assert rule["points"] == 12

        updated = client.patch(
            f"/api/v1/points/rules/{rule['id']}",
            json={"points": 15},
        )
        assert updated.status_code == 200
        assert updated.json()["points"] == 15
