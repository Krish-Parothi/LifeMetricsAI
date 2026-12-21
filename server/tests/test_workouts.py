from pathlib import Path

from fastapi.testclient import TestClient

from server.app import create_app
from server.config import Settings


def _client(tmp_path: Path) -> TestClient:
    app = create_app(Settings(environment="test", db_path=tmp_path / "workouts.db"))
    return TestClient(app)


def test_daily_workout_warmup_sets_and_split_override(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        # 2026-12-21 is Monday -> Chest & Triceps
        day = client.get("/api/v1/workouts/2026-12-21")
        assert day.status_code == 200
        data = day.json()
        assert data["day_name"] == "Monday"
        assert data["muscle_group"] == "Chest & Triceps"
        assert data["warmup_done"] is False
        first_ex = data["exercises"][0]

        # Complete warm-up and attend gym
        updated = client.patch(
            "/api/v1/workouts/2026-12-21",
            json={"gym_status": "attended", "warmup_done": True},
        )
        assert updated.status_code == 200
        assert updated.json()["gym_status"] == "attended"
        assert updated.json()["warmup_done"] is True

        # Log all target sets on first exercise -> auto-completes exercise
        ex_res = client.patch(
            f"/api/v1/workouts/exercises/{first_ex['id']}",
            json={"completed_sets": first_ex["target_sets"], "weight_kg": 85.0},
        )
        assert ex_res.status_code == 200
        assert ex_res.json()["status"] == "completed"
        assert ex_res.json()["weight_kg"] == 85.0

        # Switch Monday workout to Tuesday's Back & Biceps preset
        switched = client.patch(
            "/api/v1/workouts/2026-12-21",
            json={"apply_split_weekday": 1},
        )
        assert switched.status_code == 200
        assert switched.json()["muscle_group"] == "Back & Biceps"
        assert switched.json()["exercises"][0]["name"] == "Weighted Pull-Ups"


def test_add_reorder_skip_and_delete_daily_exercise(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        added = client.post(
            "/api/v1/workouts/2026-12-21/exercises",
            json={
                "name": "Push-Ups Burnout",
                "muscle_tag": "Chest",
                "target_sets": 2,
                "target_reps": "AMRAP",
                "weight_kg": 0.0,
            },
        )
        assert added.status_code == 201
        exercises = added.json()["exercises"]
        last = exercises[-1]
        assert last["name"] == "Push-Ups Burnout"

        # Move new exercise to position 1
        reordered = client.put(
            "/api/v1/workouts/2026-12-21/exercises/reorder",
            json={"exercise_ids": [last["id"], *[ex["id"] for ex in exercises[:-1]]]},
        )
        assert reordered.status_code == 200
        assert reordered.json()["exercises"][0]["id"] == last["id"]

        # Skip an exercise
        skipped = client.patch(
            f"/api/v1/workouts/exercises/{last['id']}",
            json={"status": "skipped"},
        )
        assert skipped.status_code == 200
        assert skipped.json()["status"] == "skipped"

        # Delete it
        deleted = client.delete(f"/api/v1/workouts/exercises/{last['id']}")
        assert deleted.status_code == 200
        assert deleted.json()["skipped_exercises"] == 0
