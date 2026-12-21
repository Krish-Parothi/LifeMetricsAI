import sqlite3

from server.routers.nutrition import fetch_daily_nutrition
from server.routers.workouts import fetch_daily_workout
from server.schemas import DailyScoreOut, HabitEventOut, PointRuleOut, ScoreLineItem


def _rule_map(conn: sqlite3.Connection) -> dict[str, sqlite3.Row]:
    rows = conn.execute("SELECT * FROM point_rules WHERE active = 1").fetchall()
    return {row["slug"]: row for row in rows}


def fetch_point_rules(conn: sqlite3.Connection) -> list[PointRuleOut]:
    """Return all configured scoring rules ordered by system/category."""
    rows = conn.execute(
        "SELECT * FROM point_rules ORDER BY is_system DESC, points DESC, id ASC"
    ).fetchall()
    return [
        PointRuleOut(
            id=row["id"],
            slug=row["slug"],
            title=row["title"],
            description=row["description"],
            category=row["category"],
            points=row["points"],
            is_system=bool(row["is_system"]),
            active=bool(row["active"]),
        )
        for row in rows
    ]


def compute_daily_score(conn: sqlite3.Connection, log_date: str) -> DailyScoreOut:
    """Compute itemized 100-pt protocol score, auto penalties, and logged habit events."""
    rules = _rule_map(conn)
    workout = fetch_daily_workout(conn, log_date)
    nutrition = fetch_daily_nutrition(conn, log_date)

    gym_pts = rules["gym_attended"]["points"] if "gym_attended" in rules else 25
    warmup_pts = rules["warmup_done"]["points"] if "warmup_done" in rules else 15
    exercises_pts = rules["exercises_done"]["points"] if "exercises_done" in rules else 30
    nutrition_pts = rules["nutrition_done"]["points"] if "nutrition_done" in rules else 30
    missed_item_pts = rules["missed_item"]["points"] if "missed_item" in rules else -5
    missed_gym_pts = rules["missed_gym"]["points"] if "missed_gym" in rules else -50

    items: list[ScoreLineItem] = []
    protocol_points = 0
    auto_penalty_points = 0
    protocol_max = gym_pts + warmup_pts + exercises_pts + nutrition_pts

    # 1. Gym Attendance
    if workout.gym_status == "attended":
        protocol_points += gym_pts
        items.append(
            ScoreLineItem(
                key="gym",
                label="Gym Session Attended",
                category="protocol",
                points=gym_pts,
                max_points=gym_pts,
                status="earned",
                detail=workout.muscle_group,
            )
        )
    elif workout.gym_status == "rest":
        protocol_points += gym_pts
        items.append(
            ScoreLineItem(
                key="gym",
                label="Active Recovery / Rest Day",
                category="protocol",
                points=gym_pts,
                max_points=gym_pts,
                status="earned",
                detail="Scheduled recovery",
            )
        )
    elif workout.gym_status == "missed":
        auto_penalty_points += missed_gym_pts
        items.append(
            ScoreLineItem(
                key="gym",
                label="Missed Gym Session",
                category="penalty",
                points=missed_gym_pts,
                max_points=gym_pts,
                status="penalty",
                detail=f"Skipped {workout.muscle_group}",
            )
        )
    else:
        items.append(
            ScoreLineItem(
                key="gym",
                label="Gym Check-In Pending",
                category="protocol",
                points=0,
                max_points=gym_pts,
                status="pending",
                detail=workout.muscle_group,
            )
        )

    # 2. Warm-up Protocol
    started_lifting = any(
        ex.completed_sets > 0 or ex.status == "completed" for ex in workout.exercises
    )
    if workout.warmup_done:
        protocol_points += warmup_pts
        items.append(
            ScoreLineItem(
                key="warmup",
                label="Warm-Up Done",
                category="protocol",
                points=warmup_pts,
                max_points=warmup_pts,
                status="earned",
                detail="Mobility & activation completed",
            )
        )
    elif started_lifting:
        auto_penalty_points += missed_item_pts
        items.append(
            ScoreLineItem(
                key="warmup",
                label="Skipped Warm-Up Before Sets",
                category="penalty",
                points=missed_item_pts,
                max_points=warmup_pts,
                status="penalty",
                detail="Check warm-up done to convert penalty to +15",
            )
        )
    else:
        items.append(
            ScoreLineItem(
                key="warmup",
                label="Warm-Up Pending",
                category="protocol",
                points=0,
                max_points=warmup_pts,
                status="pending",
                detail="Do warm-up before starting working sets",
            )
        )

    # 3. Exercises & Sets
    total_exercises = len(workout.exercises)
    if workout.gym_status == "rest" and total_exercises == 0:
        protocol_points += exercises_pts
        items.append(
            ScoreLineItem(
                key="exercises",
                label="Rest Day Mobility Complete",
                category="protocol",
                points=exercises_pts,
                max_points=exercises_pts,
                status="earned",
            )
        )
    elif total_exercises > 0:
        completed_count = workout.completed_exercises
        earned_ex_pts = round(exercises_pts * (completed_count / total_exercises))
        protocol_points += earned_ex_pts
        ex_status = (
            "earned"
            if completed_count == total_exercises
            else "partial"
            if completed_count > 0
            else "pending"
        )
        items.append(
            ScoreLineItem(
                key="exercises",
                label="Exercises & Sets",
                category="protocol",
                points=earned_ex_pts,
                max_points=exercises_pts,
                status=ex_status,
                detail=f"{completed_count}/{total_exercises} exercises completed",
            )
        )
        for ex in workout.exercises:
            if ex.status == "skipped":
                auto_penalty_points += missed_item_pts
                items.append(
                    ScoreLineItem(
                        key=f"skipped-ex-{ex.id}",
                        label=f"Missed Exercise: {ex.name}",
                        category="penalty",
                        points=missed_item_pts,
                        status="penalty",
                        detail=f"Exercise #{ex.position} skipped",
                    )
                )
    else:
        items.append(
            ScoreLineItem(
                key="exercises",
                label="Exercises Pending",
                category="protocol",
                points=0,
                max_points=exercises_pts,
                status="pending",
                detail="No exercises planned yet",
            )
        )

    # 4. Daily Protein & Nutrient Targets
    protein_share = round((nutrition_pts * 2) / 3)
    hydration_share = nutrition_pts - protein_share
    earned_nutrition = 0
    if nutrition.protein_goal_hit:
        earned_nutrition += protein_share
    if nutrition.hydration_goal_hit:
        earned_nutrition += hydration_share
    protocol_points += earned_nutrition

    nut_status = (
        "earned"
        if nutrition.protein_goal_hit and nutrition.hydration_goal_hit
        else "partial"
        if earned_nutrition > 0
        else "pending"
    )
    items.append(
        ScoreLineItem(
            key="nutrition",
            label="Protein & Hydration Goals",
            category="protocol",
            points=earned_nutrition,
            max_points=nutrition_pts,
            status=nut_status,
            detail=(
                f"{nutrition.totals.protein_g:.0f}/{nutrition.targets.protein_g:.0f}g protein · "
                f"{nutrition.totals.water_ml}/{nutrition.targets.water_ml}ml water"
            ),
        )
    )

    # 5. Logged Habit & Penalty Events
    event_rows = conn.execute(
        "SELECT * FROM habit_events WHERE log_date = ? ORDER BY id DESC",
        (log_date,),
    ).fetchall()
    events = [
        HabitEventOut(
            id=row["id"],
            log_date=row["log_date"],
            rule_id=row["rule_id"],
            slug=row["slug"],
            title=row["title"],
            points=row["points"],
            note=row["note"],
            created_at=row["created_at"],
        )
        for row in event_rows
    ]
    habit_points = sum(event.points for event in events)
    for event in events:
        items.append(
            ScoreLineItem(
                key=f"event-{event.id}",
                label=event.title,
                category="penalty" if event.points < 0 else "habit",
                points=event.points,
                status="penalty" if event.points < 0 else "earned",
                detail=event.note,
                event_id=event.id,
            )
        )

    perfect_protocol = (
        protocol_points >= protocol_max
        and workout.skipped_exercises == 0
        and workout.gym_status in ("attended", "rest")
        and workout.warmup_done
        and nutrition.protein_goal_hit
        and nutrition.hydration_goal_hit
    )

    return DailyScoreOut(
        log_date=log_date,
        protocol_points=protocol_points,
        protocol_max_points=protocol_max,
        auto_penalty_points=auto_penalty_points,
        habit_points=habit_points,
        net_points=protocol_points + auto_penalty_points + habit_points,
        perfect_protocol=perfect_protocol,
        items=items,
        events=events,
    )


def compute_total_balance_and_streaks(conn: sqlite3.Connection) -> tuple[int, int, int]:
    """Return (all_time_points, gym_streak_days, clean_streak_days)."""
    dates = [
        row["log_date"]
        for row in conn.execute("SELECT log_date FROM daily_logs ORDER BY log_date DESC").fetchall()
    ]
    total_points = sum(compute_daily_score(conn, d).net_points for d in dates)

    gym_streak = 0
    for d in dates:
        row = conn.execute(
            "SELECT gym_status FROM daily_logs WHERE log_date = ?",
            (d,),
        ).fetchone()
        if row and row["gym_status"] in ("attended", "rest"):
            gym_streak += 1
        elif row and row["gym_status"] == "planned" and gym_streak == 0:
            # Today still planned doesn't break yesterday's active streak
            continue
        else:
            break

    clean_streak = 0
    for d in dates:
        relapse = conn.execute(
            "SELECT 1 FROM habit_events WHERE log_date = ? AND slug = 'relapse_fap' LIMIT 1",
            (d,),
        ).fetchone()
        if relapse is None:
            clean_streak += 1
        else:
            break

    return total_points, gym_streak, clean_streak
