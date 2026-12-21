import sqlite3
from datetime import date, timedelta
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, status

from server.db import run_db
from server.routers.nutrition import fetch_daily_nutrition
from server.routers.splits import _row_to_exercise
from server.routers.workouts import fetch_daily_workout
from server.schemas import (
    AnalyticsDayPoint,
    AnalyticsOut,
    DashboardSummaryOut,
    HabitEventOut,
    SplitExerciseOut,
    WeeklySplitOut,
)
from server.scoring import (
    compute_daily_score,
    compute_total_balance_and_streaks,
    fetch_point_rules,
)

router = APIRouter(prefix="/api/v1", tags=["dashboard"])


def _db_path(request: Request) -> Path:
    return request.app.state.settings.db_path


def _parse_date(log_date: str) -> date:
    try:
        return date.fromisoformat(log_date)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid date format, expected YYYY-MM-DD",
        ) from exc


def _fetch_splits(conn: sqlite3.Connection) -> list[WeeklySplitOut]:
    splits = conn.execute("SELECT * FROM weekly_splits ORDER BY weekday ASC").fetchall()
    exercises = conn.execute(
        "SELECT * FROM split_exercises ORDER BY weekday ASC, position ASC, id ASC"
    ).fetchall()
    by_day: dict[int, list[SplitExerciseOut]] = {day: [] for day in range(7)}
    for row in exercises:
        by_day[row["weekday"]].append(_row_to_exercise(row))
    return [
        WeeklySplitOut(
            weekday=row["weekday"],
            day_name=row["day_name"],
            muscle_group=row["muscle_group"],
            is_rest_day=bool(row["is_rest_day"]),
            warmup_plan=row["warmup_plan"],
            notes=row["notes"],
            exercises=by_day.get(row["weekday"], []),
        )
        for row in splits
    ]


@router.get("/dashboard/{log_date}")
async def get_dashboard_summary(request: Request, log_date: str) -> DashboardSummaryOut:
    """Return workout, nutrition, score breakdown, rules, splits, and streaks in one call."""
    _parse_date(log_date)

    def _query(conn: sqlite3.Connection) -> DashboardSummaryOut:
        workout = fetch_daily_workout(conn, log_date)
        nutrition = fetch_daily_nutrition(conn, log_date)
        score = compute_daily_score(conn, log_date)
        total_points, gym_streak, clean_streak = compute_total_balance_and_streaks(conn)
        rules = fetch_point_rules(conn)
        splits = _fetch_splits(conn)
        return DashboardSummaryOut(
            log_date=log_date,
            total_points=total_points,
            gym_streak=gym_streak,
            clean_streak=clean_streak,
            workout=workout,
            nutrition=nutrition,
            score=score,
            rules=rules,
            splits=splits,
        )

    return await run_db(_db_path(request), _query)


@router.get("/analytics")
async def get_analytics(
    request: Request,
    end_date: str | None = None,
    days: Annotated[int, Query(ge=3, le=60)] = 14,
) -> AnalyticsOut:
    """Return N-day score trends, protein adherence, workout rates, and recent events."""
    target_end = _parse_date(end_date) if end_date else date.today()

    def _query(conn: sqlite3.Connection) -> AnalyticsOut:
        total_points, gym_streak, clean_streak = compute_total_balance_and_streaks(conn)
        date_list = [
            (target_end - timedelta(days=offset)).isoformat() for offset in range(days - 1, -1, -1)
        ]

        logged_dates = {
            row["log_date"]
            for row in conn.execute(
                "SELECT log_date FROM daily_logs WHERE log_date BETWEEN ? AND ?",
                (date_list[0], date_list[-1]),
            ).fetchall()
        }

        splits_by_weekday = {
            row["weekday"]: row for row in conn.execute("SELECT * FROM weekly_splits").fetchall()
        }
        target_row = conn.execute("SELECT protein_g FROM nutrition_targets WHERE id = 1").fetchone()
        default_protein_target = float(target_row["protein_g"]) if target_row else 160.0

        trend: list[AnalyticsDayPoint] = []
        active_scores: list[int] = []
        gym_scheduled = 0
        gym_hit = 0
        protein_hit_days = 0
        perfect_days = 0

        for d_str in date_list:
            if d_str in logged_dates:
                workout = fetch_daily_workout(conn, d_str)
                nutrition = fetch_daily_nutrition(conn, d_str)
                score = compute_daily_score(conn, d_str)
                relapsed = any(ev.slug == "relapse_fap" for ev in score.events)
                trend.append(
                    AnalyticsDayPoint(
                        log_date=d_str,
                        muscle_group=workout.muscle_group,
                        gym_status=workout.gym_status,
                        warmup_done=workout.warmup_done,
                        completed_exercises=workout.completed_exercises,
                        total_exercises=len(workout.exercises),
                        protein_g=nutrition.totals.protein_g,
                        protein_target_g=nutrition.targets.protein_g,
                        calories_kcal=nutrition.totals.calories_kcal,
                        water_ml=nutrition.totals.water_ml,
                        protocol_points=score.protocol_points,
                        net_points=score.net_points,
                        perfect_protocol=score.perfect_protocol,
                        relapsed=relapsed,
                    )
                )
                active_scores.append(score.net_points)
                if workout.gym_status != "rest":
                    gym_scheduled += 1
                    if workout.gym_status == "attended":
                        gym_hit += 1
                if nutrition.protein_goal_hit:
                    protein_hit_days += 1
                if score.perfect_protocol:
                    perfect_days += 1
            else:
                weekday = date.fromisoformat(d_str).weekday()
                split = splits_by_weekday.get(weekday)
                trend.append(
                    AnalyticsDayPoint(
                        log_date=d_str,
                        muscle_group=split["muscle_group"] if split else "Training",
                        gym_status="rest" if (split and split["is_rest_day"]) else "planned",
                        warmup_done=False,
                        completed_exercises=0,
                        total_exercises=0,
                        protein_g=0.0,
                        protein_target_g=default_protein_target,
                        calories_kcal=0.0,
                        water_ml=0,
                        protocol_points=0,
                        net_points=0,
                        perfect_protocol=False,
                        relapsed=False,
                    )
                )

        recent_rows = conn.execute(
            "SELECT * FROM habit_events ORDER BY log_date DESC, id DESC LIMIT 25"
        ).fetchall()
        recent_events = [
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
            for row in recent_rows
        ]

        avg_score = round(sum(active_scores) / len(active_scores), 1) if active_scores else 0.0
        gym_adherence_pct = (
            round((gym_hit / gym_scheduled) * 100, 1) if gym_scheduled > 0 else 100.0
        )

        return AnalyticsOut(
            end_date=target_end.isoformat(),
            days=days,
            total_points=total_points,
            gym_streak=gym_streak,
            clean_streak=clean_streak,
            average_score=avg_score,
            gym_adherence_pct=gym_adherence_pct,
            protein_hit_days=protein_hit_days,
            perfect_days=perfect_days,
            trend=trend,
            recent_events=recent_events,
        )

    return await run_db(_db_path(request), _query)
