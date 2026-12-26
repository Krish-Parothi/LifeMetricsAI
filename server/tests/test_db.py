from pathlib import Path

from server.db import db_session, ensure_daily_log, init_db


def test_init_db_seeds_weekly_split_targets_and_rules(tmp_path: Path) -> None:
    db_path = tmp_path / "test.db"
    init_db(db_path)

    with db_session(db_path) as conn:
        splits = conn.execute("SELECT * FROM weekly_splits ORDER BY weekday").fetchall()
        exercises = conn.execute("SELECT * FROM split_exercises").fetchall()
        targets = conn.execute("SELECT * FROM nutrition_targets WHERE id = 1").fetchone()
        rules = conn.execute("SELECT slug, points FROM point_rules").fetchall()

    assert len(splits) == 7
    assert splits[0]["day_name"] == "Monday"
    assert splits[0]["muscle_group"] == "Chest & Triceps"
    assert len(exercises) >= 20
    assert targets is not None
    assert targets["protein_g"] == 160
    rule_map = {row["slug"]: row["points"] for row in rules}
    assert rule_map["missed_gym"] == -50
    assert rule_map["relapse_fap"] == -1000
    assert rule_map["missed_item"] == -5
    assert (
        rule_map["gym_attended"]
        + rule_map["warmup_done"]
        + rule_map["exercises_done"]
        + rule_map["nutrition_done"]
        == 100
    )


def test_ensure_daily_log_clones_monday_chest_exercises(tmp_path: Path) -> None:
    db_path = tmp_path / "test.db"
    init_db(db_path)

    # 2026-12-21 is a Monday (weekday=0)
    with db_session(db_path) as conn:
        log = ensure_daily_log(conn, "2026-12-21")
        exercises = conn.execute(
            "SELECT * FROM daily_exercises WHERE log_date = ? ORDER BY position",
            ("2026-12-21",),
        ).fetchall()

    assert log["muscle_group"] == "Chest & Triceps"
    assert log["gym_status"] == "planned"
    assert len(exercises) == 6
    assert exercises[0]["name"] == "Incline Dumbbell Press"
    assert exercises[0]["position"] == 1
    assert exercises[3]["name"] == "Straight-Bar Cable Pushdown"
    assert exercises[5]["name"] == "EZ-Bar Skull Crusher"


def test_wednesday_and_saturday_legs_shoulders_order(tmp_path: Path) -> None:
    db_path = tmp_path / "test.db"
    init_db(db_path)

    with db_session(db_path) as conn:
        wed = conn.execute(
            "SELECT name FROM split_exercises WHERE weekday = 2 ORDER BY position"
        ).fetchall()
        sat = conn.execute(
            "SELECT name FROM split_exercises WHERE weekday = 5 ORDER BY position"
        ).fetchall()

    wed_names = [row["name"] for row in wed]
    sat_names = [row["name"] for row in sat]

    assert wed_names[:5] == [
        "Leg Press",
        "Hamstring Curl",
        "Hip Adductor (Inner Thigh)",
        "Hip Abductor (Outer Hips)",
        "Standing Calf Raises",
    ]
    assert wed_names[5:] == [
        "Shoulder Press",
        "Lateral Raises",
        "Reverse Pec-Dec Fly",
        "Shrugs",
    ]
    assert sat_names[:4] == [
        "Shoulder Press",
        "Lateral Raises",
        "Reverse Pec-Dec Fly",
        "Shrugs",
    ]
    assert sat_names[4:] == [
        "Leg Extension (Quadriceps)",
        "Hamstring Curl",
        "Hip Thrust / Glute Bridge",
        "Standing Calf Raises",
    ]
