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
