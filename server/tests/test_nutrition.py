from pathlib import Path

from fastapi.testclient import TestClient

from server.app import create_app
from server.config import Settings


def _client(tmp_path: Path) -> TestClient:
    app = create_app(Settings(environment="test", db_path=tmp_path / "nutrition.db"))
    return TestClient(app)


def test_nutrition_targets_and_meal_logging(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        targets = client.put(
            "/api/v1/nutrition/targets",
            json={"protein_g": 150.0, "calories_kcal": 2300, "water_ml": 3000},
        )
        assert targets.status_code == 200
        assert targets.json()["protein_g"] == 150.0

        m1 = client.post(
            "/api/v1/nutrition/2026-12-21/meals",
            json={
                "meal_type": "shake",
                "name": "Double Scoop Whey + Creatine",
                "calories_kcal": 260,
                "protein_g": 50,
                "carbs_g": 6,
                "fat_g": 3,
                "water_ml": 500,
                "micronutrients": "Creatine 5g",
            },
        )
        assert m1.status_code == 201
        assert m1.json()["totals"]["protein_g"] == 50.0

        m2 = client.post(
            "/api/v1/nutrition/2026-12-21/meals",
            json={
                "meal_type": "dinner",
                "name": "Grilled Chicken Breast & Rice",
                "calories_kcal": 850,
                "protein_g": 105,
                "carbs_g": 85,
                "fat_g": 12,
                "fiber_g": 8,
                "water_ml": 2000,
            },
        )
        assert m2.status_code == 201
        summary = m2.json()
        assert summary["totals"]["protein_g"] == 155.0
        assert summary["protein_goal_hit"] is True
        assert summary["hydration_goal_hit"] is True

        meal_id = summary["entries"][0]["id"]
        after_delete = client.delete(f"/api/v1/nutrition/meals/{meal_id}")
        assert after_delete.status_code == 200
        assert after_delete.json()["totals"]["protein_g"] == 50.0
        assert after_delete.json()["protein_goal_hit"] is False
