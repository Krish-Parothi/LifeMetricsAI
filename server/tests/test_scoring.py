from pathlib import Path

from fastapi.testclient import TestClient

from server.app import create_app
from server.config import Settings


def _client(tmp_path: Path) -> TestClient:
    app = create_app(Settings(environment="test", db_path=tmp_path / "scoring.db"))
    return TestClient(app)


def test_perfect_day_earns_100_protocol_points(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        # 2026-12-21 Monday: attend gym, finish warmup, complete all 5 exercises
        workout = client.patch(
            "/api/v1/workouts/2026-12-21",
            json={"gym_status": "attended", "warmup_done": True},
        ).json()
        for ex in workout["exercises"]:
            client.patch(
                f"/api/v1/workouts/exercises/{ex['id']}",
                json={"completed_sets": ex["target_sets"]},
            )

        # Hit protein (160g) and hydration (3500ml)
        client.post(
            "/api/v1/nutrition/2026-12-21/meals",
            json={
                "meal_type": "dinner",
                "name": "High Protein Full Day",
                "calories_kcal": 2300,
                "protein_g": 165,
                "water_ml": 3500,
            },
        )

        score = client.get("/api/v1/points/2026-12-21").json()
        assert score["protocol_points"] == 100
        assert score["auto_penalty_points"] == 0
        assert score["net_points"] == 100
        assert score["perfect_protocol"] is True


def test_penalties_missed_exercise_missed_gym_and_relapse(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        # Skipping an exercise costs -5, skipping warmup before sets costs -5
        workout = client.get("/api/v1/workouts/2026-12-21").json()
        ex1, ex2 = workout["exercises"][0], workout["exercises"][1]
        client.patch(
            f"/api/v1/workouts/exercises/{ex1['id']}",
            json={"completed_sets": ex1["target_sets"]},
        )
        client.patch(
            f"/api/v1/workouts/exercises/{ex2['id']}",
            json={"status": "skipped"},
        )
        score1 = client.get("/api/v1/points/2026-12-21").json()
        assert score1["auto_penalty_points"] == -10

        # Marking gym missed costs -50, relapse costs -1000
        client.patch(
            "/api/v1/workouts/2026-12-22",
            json={"gym_status": "missed"},
        )
        relapse = client.post(
            "/api/v1/points/2026-12-22/events",
            json={"slug": "relapse_fap", "note": "Resetting streak"},
        )
        assert relapse.status_code == 201
        data = relapse.json()
        assert data["auto_penalty_points"] == -50
        assert data["habit_points"] == -1000
        assert data["net_points"] == -1050

        # Delete event cleanly reverts -1000
        event_id = data["events"][0]["id"]
        reverted = client.delete(f"/api/v1/points/events/{event_id}").json()
        assert reverted["habit_points"] == 0
        assert reverted["net_points"] == -50
