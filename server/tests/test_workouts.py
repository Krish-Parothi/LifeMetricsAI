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
        assert switched.json()["exercises"][0]["name"] == "Lat Pulldown"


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


def test_per_set_actual_reps_weight_and_history_volume(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        day = client.get("/api/v1/workouts/2026-12-21").json()
        first = day["exercises"][0]
        # Reduce target_sets to 2 so logging 2 actual sets completes it
        client.patch(f"/api/v1/workouts/exercises/{first['id']}", json={"target_sets": 2})

        s1 = client.put(
            f"/api/v1/workouts/exercises/{first['id']}/sets/1",
            json={"actual_reps": 10, "actual_weight_kg": 60.0, "completed": True},
        )
        assert s1.status_code == 200
        assert s1.json()["completed_sets"] == 1
        assert s1.json()["status"] == "pending"
        assert s1.json()["set_logs"][0]["actual_reps"] == 10
        assert s1.json()["set_logs"][0]["actual_weight_kg"] == 60.0

        s2 = client.put(
            f"/api/v1/workouts/exercises/{first['id']}/sets/2",
            json={"actual_reps": 8, "actual_weight_kg": 65.0, "completed": True},
        )
        assert s2.status_code == 200
        assert s2.json()["completed_sets"] == 2
        assert s2.json()["status"] == "completed"
        assert len(s2.json()["set_logs"]) == 2

        history = client.get("/api/v1/workouts/history/recent?end_date=2026-12-21&days=7")
        assert history.status_code == 200
        items = history.json()
        assert len(items) == 1
        # Volume = 10*60 + 8*65 = 600 + 520 = 1120 kg
        assert items[0]["volume_kg"] == 1120.0
        assert items[0]["completed_exercises"] == 1

        # Deleting set 2 reverts completion back to pending
        after_del = client.delete(f"/api/v1/workouts/exercises/{first['id']}/sets/2")
        assert after_del.status_code == 200
        assert after_del.json()["completed_sets"] == 1
        assert after_del.json()["status"] == "pending"


def test_drop_set_flag_entries_and_volume(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        day = client.get("/api/v1/workouts/2026-12-21").json()
        ex = day["exercises"][0]

        res = client.put(
            f"/api/v1/workouts/exercises/{ex['id']}/sets/1",
            json={
                "actual_reps": 8,
                "actual_weight_kg": 60.0,
                "completed": True,
                "is_drop_set": True,
                "drops": [
                    {"actual_reps": 10, "actual_weight_kg": 45.0},
                    {"actual_reps": 12, "actual_weight_kg": 30.0},
                ],
            },
        )
        assert res.status_code == 200
        set1 = res.json()["set_logs"][0]
        assert set1["is_drop_set"] is True
        assert len(set1["drops"]) == 2
        assert set1["drops"][0]["actual_weight_kg"] == 45.0
        assert set1["drops"][1]["actual_reps"] == 12

        # Volume = 8*60 + 10*45 + 12*30 = 480 + 450 + 360 = 1290 kg
        history = client.get("/api/v1/workouts/history/recent?end_date=2026-12-21&days=7").json()
        assert history[0]["volume_kg"] == 1290.0

        # Turning off drop set clears its drop entries
        cleared = client.put(
            f"/api/v1/workouts/exercises/{ex['id']}/sets/1",
            json={
                "actual_reps": 8,
                "actual_weight_kg": 60.0,
                "completed": True,
                "is_drop_set": False,
            },
        )
        assert cleared.status_code == 200
        assert cleared.json()["set_logs"][0]["is_drop_set"] is False
        assert cleared.json()["set_logs"][0]["drops"] == []
