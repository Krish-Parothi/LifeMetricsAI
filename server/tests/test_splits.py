from pathlib import Path

from fastapi.testclient import TestClient

from server.app import create_app
from server.config import Settings


def _client(tmp_path: Path) -> TestClient:
    app = create_app(Settings(environment="test", db_path=tmp_path / "splits.db"))
    return TestClient(app)


def test_list_and_update_weekly_split(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        splits = client.get("/api/v1/splits").json()
        assert len(splits) == 7
        assert splits[0]["muscle_group"] == "Chest & Triceps"

        updated = client.put(
            "/api/v1/splits/0",
            json={
                "muscle_group": "Chest & Shoulders",
                "warmup_plan": "10 min incline treadmill + shoulder rotations",
            },
        )
        assert updated.status_code == 200
        assert updated.json()["muscle_group"] == "Chest & Shoulders"
        assert "10 min incline" in updated.json()["warmup_plan"]


def test_add_reorder_update_and_delete_split_exercise(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        added = client.post(
            "/api/v1/splits/0/exercises",
            json={
                "name": "Pec Deck Machine",
                "muscle_tag": "Chest",
                "target_sets": 3,
                "target_reps": "12-15",
                "target_weight_kg": 45.0,
            },
        )
        assert added.status_code == 201
        exercises = added.json()["exercises"]
        assert exercises[-1]["name"] == "Pec Deck Machine"

        ids = [ex["id"] for ex in exercises]
        reordered_ids = [ids[-1], *ids[:-1]]
        reordered = client.put(
            "/api/v1/splits/0/exercises/reorder",
            json={"exercise_ids": reordered_ids},
        )
        assert reordered.status_code == 200
        assert reordered.json()["exercises"][0]["name"] == "Pec Deck Machine"
        assert reordered.json()["exercises"][0]["position"] == 1

        patched = client.patch(
            f"/api/v1/splits/exercises/{ids[-1]}",
            json={"target_sets": 4, "target_weight_kg": 50.0},
        )
        assert patched.status_code == 200
        assert patched.json()["target_sets"] == 4
        assert patched.json()["target_weight_kg"] == 50.0

        deleted = client.delete(f"/api/v1/splits/exercises/{ids[-1]}")
        assert deleted.status_code == 200
        remaining = deleted.json()["exercises"]
        assert [ex["position"] for ex in remaining] == list(range(1, len(remaining) + 1))


def test_weekly_plan_edits_sync_to_today_without_losing_logged_sets(tmp_path: Path) -> None:
    from datetime import date

    today = date.today()
    weekday = today.weekday()
    today_iso = today.isoformat()

    with _client(tmp_path) as client:
        # Open today's daily log and log Set 1 on its first exercise
        initial = client.get(f"/api/v1/workouts/{today_iso}").json()
        first_ex = initial["exercises"][0]
        client.put(
            f"/api/v1/workouts/exercises/{first_ex['id']}/sets/1",
            json={"actual_reps": 10, "actual_weight_kg": 50.0, "completed": True},
        )

        # Update today's weekday split title & warmup
        client.put(
            f"/api/v1/splits/{weekday}",
            json={"muscle_group": "Custom Focus Day", "warmup_plan": "10 min jump rope"},
        )
        # Add a new exercise to today's weekday split
        updated_split = client.post(
            f"/api/v1/splits/{weekday}/exercises",
            json={
                "name": "Decline Push-Ups",
                "muscle_tag": "Chest",
                "target_sets": 3,
                "target_reps": "15",
                "target_weight_kg": 0.0,
            },
        ).json()
        added_id = updated_split["exercises"][-1]["id"]

        # Bump target_sets on first split exercise
        first_split_id = updated_split["exercises"][0]["id"]
        client.patch(
            f"/api/v1/splits/exercises/{first_split_id}",
            json={"target_sets": 5},
        )

        # Today's daily log reflects all weekly plan edits AND keeps Set 1!
        synced = client.get(f"/api/v1/workouts/{today_iso}").json()
        assert synced["muscle_group"] == "Custom Focus Day"
        assert synced["warmup_notes"] == "10 min jump rope"
        assert any(ex["name"] == "Decline Push-Ups" for ex in synced["exercises"])
        assert synced["exercises"][0]["target_sets"] == 5
        assert synced["exercises"][0]["completed_sets"] == 1
        assert synced["exercises"][0]["set_logs"][0]["actual_reps"] == 10

        # Delete the unstarted exercise from the weekly plan -> removed from today
        client.delete(f"/api/v1/splits/exercises/{added_id}")
        after_delete = client.get(f"/api/v1/workouts/{today_iso}").json()
        assert all(ex["name"] != "Decline Push-Ups" for ex in after_delete["exercises"])
