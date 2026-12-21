from pathlib import Path

from fastapi.testclient import TestClient

from server.app import create_app
from server.config import Settings


def test_full_multi_day_protocol_penalties_and_streaks(tmp_path: Path) -> None:
    app = create_app(Settings(environment="test", db_path=tmp_path / "e2e.db"))

    with TestClient(app) as client:
        # Day 1 (2026-12-21 Monday): Full 100-pt protocol + 25-pt clean discipline
        day1 = client.get("/api/v1/dashboard/2026-12-21").json()
        assert day1["workout"]["muscle_group"] == "Chest & Triceps"

        client.patch(
            "/api/v1/workouts/2026-12-21",
            json={"gym_status": "attended", "warmup_done": True},
        )
        for ex in day1["workout"]["exercises"]:
            client.patch(
                f"/api/v1/workouts/exercises/{ex['id']}",
                json={"completed_sets": ex["target_sets"]},
            )
        client.post(
            "/api/v1/nutrition/2026-12-21/meals",
            json={
                "meal_type": "dinner",
                "name": "Full Macro Day",
                "calories_kcal": 2400,
                "protein_g": 165,
                "water_ml": 3500,
            },
        )
        client.post(
            "/api/v1/points/2026-12-21/events",
            json={"slug": "clean_day"},
        )

        # Day 2 (2026-12-22 Tuesday): Missed gym (-50) + Relapse (-1000)
        client.patch("/api/v1/workouts/2026-12-22", json={"gym_status": "missed"})
        client.post(
            "/api/v1/points/2026-12-22/events",
            json={"slug": "relapse_fap"},
        )

        # Day 3 (2026-12-23 Wednesday): Bounce back with attended gym + warmup + 1 skipped ex (-5)
        w3 = client.patch(
            "/api/v1/workouts/2026-12-23",
            json={"gym_status": "attended", "warmup_done": True},
        ).json()
        client.patch(
            f"/api/v1/workouts/exercises/{w3['exercises'][0]['id']}",
            json={"status": "skipped"},
        )

        dash3 = client.get("/api/v1/dashboard/2026-12-23").json()
        # Day 1 (+125), Day 2 (-1050), Day 3 (+25 gym + 15 warmup - 5 skipped = +35)
        assert dash3["score"]["net_points"] == 35
        assert dash3["total_points"] == 125 - 1050 + 35
        assert dash3["gym_streak"] == 1
        assert dash3["clean_streak"] == 1

        analytics = client.get("/api/v1/analytics?end_date=2026-12-23&days=7").json()
        assert analytics["perfect_days"] == 1
        assert analytics["protein_hit_days"] == 1
        assert analytics["trend"][-2]["relapsed"] is True
