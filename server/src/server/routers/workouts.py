import sqlite3
from datetime import date, timedelta
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, status
from fastapi import Path as ApiPath

from server.db import ensure_daily_log, run_db, utc_now_iso
from server.schemas import (
    DailyExerciseCreate,
    DailyExerciseOut,
    DailyExerciseUpdate,
    DailyWorkoutOut,
    DailyWorkoutUpdate,
    DropSetEntryOut,
    ExerciseSetLogOut,
    ExerciseSetLogUpsert,
    ReorderRequest,
    WorkoutHistoryItemOut,
)

router = APIRouter(prefix="/api/v1/workouts", tags=["workouts"])

_DAY_NAMES = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")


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


def _row_to_set_log(
    row: sqlite3.Row,
    drops: list[DropSetEntryOut] | None = None,
) -> ExerciseSetLogOut:
    return ExerciseSetLogOut(
        id=row["id"],
        set_number=row["set_number"],
        actual_reps=row["actual_reps"],
        actual_weight_kg=row["actual_weight_kg"],
        completed=bool(row["completed"]),
        is_drop_set=bool(row["is_drop_set"]),
        drops=drops if drops is not None else [],
    )


def _fetch_sets_map(
    conn: sqlite3.Connection, exercise_ids: list[int]
) -> dict[int, list[ExerciseSetLogOut]]:
    if not exercise_ids:
        return {}
    placeholders = ",".join("?" for _ in exercise_ids)
    rows = conn.execute(
        f"""
        SELECT * FROM daily_exercise_sets
        WHERE daily_exercise_id IN ({placeholders})
        ORDER BY set_number ASC
        """,
        exercise_ids,
    ).fetchall()

    set_log_ids = [row["id"] for row in rows]
    drops_map: dict[int, list[DropSetEntryOut]] = {sid: [] for sid in set_log_ids}
    if set_log_ids:
        drop_placeholders = ",".join("?" for _ in set_log_ids)
        drop_rows = conn.execute(
            f"""
            SELECT * FROM daily_exercise_set_drops
            WHERE set_log_id IN ({drop_placeholders})
            ORDER BY drop_order ASC, id ASC
            """,
            set_log_ids,
        ).fetchall()
        for drow in drop_rows:
            drops_map[drow["set_log_id"]].append(
                DropSetEntryOut(
                    id=drow["id"],
                    drop_order=drow["drop_order"],
                    actual_reps=drow["actual_reps"],
                    actual_weight_kg=drow["actual_weight_kg"],
                )
            )

    sets_map: dict[int, list[ExerciseSetLogOut]] = {ex_id: [] for ex_id in exercise_ids}
    for row in rows:
        sets_map[row["daily_exercise_id"]].append(
            _row_to_set_log(row, drops_map.get(row["id"], []))
        )
    return sets_map


def _row_to_daily_exercise(
    row: sqlite3.Row,
    set_logs: list[ExerciseSetLogOut] | None = None,
) -> DailyExerciseOut:
    return DailyExerciseOut(
        id=row["id"],
        log_date=row["log_date"],
        position=row["position"],
        name=row["name"],
        muscle_tag=row["muscle_tag"],
        target_sets=row["target_sets"],
        completed_sets=row["completed_sets"],
        target_reps=row["target_reps"],
        weight_kg=row["weight_kg"],
        status=row["status"],
        notes=row["notes"],
        set_logs=set_logs if set_logs is not None else [],
    )


def fetch_daily_workout(conn: sqlite3.Connection, log_date: str) -> DailyWorkoutOut:
    """Read or lazily initialize a full daily workout log."""
    parsed = _parse_date(log_date)
    log_row = ensure_daily_log(conn, log_date)
    exercise_rows = conn.execute(
        """
        SELECT * FROM daily_exercises
        WHERE log_date = ?
        ORDER BY position ASC, id ASC
        """,
        (log_date,),
    ).fetchall()

    ex_ids = [row["id"] for row in exercise_rows]
    sets_map = _fetch_sets_map(conn, ex_ids)
    exercises = [_row_to_daily_exercise(row, sets_map.get(row["id"], [])) for row in exercise_rows]
    weekday = parsed.weekday()
    return DailyWorkoutOut(
        log_date=log_date,
        weekday=weekday,
        day_name=_DAY_NAMES[weekday],
        muscle_group=log_row["muscle_group"],
        gym_status=log_row["gym_status"],
        warmup_done=bool(log_row["warmup_done"]),
        warmup_notes=log_row["warmup_notes"],
        workout_notes=log_row["workout_notes"],
        exercises=exercises,
        completed_sets_total=sum(ex.completed_sets for ex in exercises),
        target_sets_total=sum(ex.target_sets for ex in exercises),
        completed_exercises=sum(1 for ex in exercises if ex.status == "completed"),
        skipped_exercises=sum(1 for ex in exercises if ex.status == "skipped"),
    )


def _compact_daily_positions(conn: sqlite3.Connection, log_date: str) -> None:
    rows = conn.execute(
        "SELECT id FROM daily_exercises WHERE log_date = ? ORDER BY position ASC, id ASC",
        (log_date,),
    ).fetchall()
    for position, row in enumerate(rows, start=1):
        conn.execute(
            "UPDATE daily_exercises SET position = ? WHERE id = ?",
            (position, row["id"]),
        )


@router.get("/history/recent")
async def get_recent_workout_history(
    request: Request,
    end_date: str | None = None,
    days: Annotated[int, Query(ge=3, le=60)] = 7,
) -> list[WorkoutHistoryItemOut]:
    """Return recent daily workout logs including total volume from actual logged sets."""
    target_end = _parse_date(end_date) if end_date else date.today()
    start_date = target_end - timedelta(days=days - 1)

    def _query(conn: sqlite3.Connection) -> list[WorkoutHistoryItemOut]:
        log_rows = conn.execute(
            """
            SELECT * FROM daily_logs
            WHERE log_date BETWEEN ? AND ?
            ORDER BY log_date DESC
            """,
            (start_date.isoformat(), target_end.isoformat()),
        ).fetchall()
        results: list[WorkoutHistoryItemOut] = []
        for row in log_rows:
            log_date = row["log_date"]
            parsed = date.fromisoformat(log_date)
            ex_rows = conn.execute(
                "SELECT id, status, target_sets, completed_sets FROM daily_exercises "
                "WHERE log_date = ?",
                (log_date,),
            ).fetchall()
            ex_ids = [ex["id"] for ex in ex_rows]
            volume_kg = 0.0
            if ex_ids:
                placeholders = ",".join("?" for _ in ex_ids)
                vol_row = conn.execute(
                    f"""
                    SELECT COALESCE(SUM(actual_reps * actual_weight_kg), 0) AS vol
                    FROM daily_exercise_sets
                    WHERE daily_exercise_id IN ({placeholders}) AND completed = 1
                    """,
                    ex_ids,
                ).fetchone()
                drop_vol_row = conn.execute(
                    f"""
                    SELECT COALESCE(SUM(d.actual_reps * d.actual_weight_kg), 0) AS vol
                    FROM daily_exercise_set_drops d
                    JOIN daily_exercise_sets s ON s.id = d.set_log_id
                    WHERE s.daily_exercise_id IN ({placeholders})
                      AND s.completed = 1
                      AND s.is_drop_set = 1
                    """,
                    ex_ids,
                ).fetchone()
                base_vol = float(vol_row["vol"]) if vol_row else 0.0
                drop_vol = float(drop_vol_row["vol"]) if drop_vol_row else 0.0
                volume_kg = round(base_vol + drop_vol, 1)
            results.append(
                WorkoutHistoryItemOut(
                    log_date=log_date,
                    day_name=_DAY_NAMES[parsed.weekday()],
                    muscle_group=row["muscle_group"],
                    gym_status=row["gym_status"],
                    warmup_done=bool(row["warmup_done"]),
                    completed_exercises=sum(1 for ex in ex_rows if ex["status"] == "completed"),
                    total_exercises=len(ex_rows),
                    completed_sets_total=sum(ex["completed_sets"] for ex in ex_rows),
                    target_sets_total=sum(ex["target_sets"] for ex in ex_rows),
                    volume_kg=volume_kg,
                )
            )
        return results

    return await run_db(_db_path(request), _query)


@router.get("/{log_date}")
async def get_daily_workout(request: Request, log_date: str) -> DailyWorkoutOut:
    """Return the workout log, warm-up status, and ordered exercises for log_date."""
    _parse_date(log_date)
    return await run_db(_db_path(request), lambda conn: fetch_daily_workout(conn, log_date))


@router.patch("/{log_date}")
async def update_daily_workout(
    request: Request,
    log_date: str,
    body: DailyWorkoutUpdate,
) -> DailyWorkoutOut:
    """Update day muscle group focus, gym attendance, warm-up status, or apply a split preset."""
    _parse_date(log_date)

    def _update(conn: sqlite3.Connection) -> DailyWorkoutOut:
        current = ensure_daily_log(conn, log_date)
        muscle_group = current["muscle_group"]
        gym_status = current["gym_status"]
        warmup_notes = current["warmup_notes"]

        if body.apply_split_weekday is not None:
            split = conn.execute(
                "SELECT * FROM weekly_splits WHERE weekday = ?",
                (body.apply_split_weekday,),
            ).fetchone()
            if split is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND, detail="Split weekday not found"
                )
            muscle_group = split["muscle_group"]
            warmup_notes = split["warmup_plan"]
            gym_status = "rest" if split["is_rest_day"] else "planned"
            conn.execute("DELETE FROM daily_exercises WHERE log_date = ?", (log_date,))
            templates = conn.execute(
                """
                SELECT position, name, muscle_tag, target_sets, target_reps, target_weight_kg
                FROM split_exercises
                WHERE weekday = ?
                ORDER BY position ASC, id ASC
                """,
                (body.apply_split_weekday,),
            ).fetchall()
            conn.executemany(
                """
                INSERT INTO daily_exercises (
                    log_date, position, name, muscle_tag, target_sets, completed_sets,
                    target_reps, weight_kg, status, notes
                ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'pending', '')
                """,
                [
                    (
                        log_date,
                        row["position"],
                        row["name"],
                        row["muscle_tag"],
                        row["target_sets"],
                        row["target_reps"],
                        row["target_weight_kg"],
                    )
                    for row in templates
                ],
            )

        if body.muscle_group is not None:
            muscle_group = body.muscle_group.strip()
        if body.gym_status is not None:
            gym_status = body.gym_status
        if body.warmup_notes is not None:
            warmup_notes = body.warmup_notes

        warmup_done = (
            int(body.warmup_done) if body.warmup_done is not None else current["warmup_done"]
        )
        workout_notes = (
            body.workout_notes if body.workout_notes is not None else current["workout_notes"]
        )

        conn.execute(
            """
            UPDATE daily_logs
            SET muscle_group = ?, gym_status = ?, warmup_done = ?,
                warmup_notes = ?, workout_notes = ?, updated_at = ?
            WHERE log_date = ?
            """,
            (
                muscle_group,
                gym_status,
                warmup_done,
                warmup_notes,
                workout_notes,
                utc_now_iso(),
                log_date,
            ),
        )
        return fetch_daily_workout(conn, log_date)

    return await run_db(_db_path(request), _update)


@router.post("/{log_date}/exercises", status_code=status.HTTP_201_CREATED)
async def add_daily_exercise(
    request: Request,
    log_date: str,
    body: DailyExerciseCreate,
) -> DailyWorkoutOut:
    """Append a custom exercise to log_date's workout."""
    _parse_date(log_date)

    def _insert(conn: sqlite3.Connection) -> DailyWorkoutOut:
        ensure_daily_log(conn, log_date)
        max_pos = conn.execute(
            "SELECT COALESCE(MAX(position), 0) FROM daily_exercises WHERE log_date = ?",
            (log_date,),
        ).fetchone()[0]
        conn.execute(
            """
            INSERT INTO daily_exercises (
                log_date, position, name, muscle_tag, target_sets, completed_sets,
                target_reps, weight_kg, status, notes
            ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'pending', ?)
            """,
            (
                log_date,
                max_pos + 1,
                body.name.strip(),
                body.muscle_tag.strip(),
                body.target_sets,
                body.target_reps.strip(),
                body.weight_kg,
                body.notes.strip(),
            ),
        )
        return fetch_daily_workout(conn, log_date)

    return await run_db(_db_path(request), _insert)


@router.patch("/exercises/{exercise_id}")
async def update_daily_exercise(
    request: Request,
    exercise_id: int,
    body: DailyExerciseUpdate,
) -> DailyExerciseOut:
    """Update completed sets, weight, reps, or completion/skip status for a daily exercise."""

    def _update(conn: sqlite3.Connection) -> DailyExerciseOut:
        current = conn.execute(
            "SELECT * FROM daily_exercises WHERE id = ?",
            (exercise_id,),
        ).fetchone()
        if current is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Daily exercise not found"
            )

        target_sets = body.target_sets if body.target_sets is not None else current["target_sets"]
        completed_sets = (
            body.completed_sets if body.completed_sets is not None else current["completed_sets"]
        )
        new_status = current["status"]

        if body.status is not None:
            new_status = body.status
            if new_status == "completed":
                completed_sets = max(completed_sets, target_sets)
            elif new_status == "pending" and body.completed_sets is None:
                completed_sets = min(completed_sets, max(target_sets - 1, 0))
        elif body.completed_sets is not None or body.target_sets is not None:
            if completed_sets >= target_sets:
                new_status = "completed"
            elif new_status == "completed":
                new_status = "pending"

        conn.execute(
            """
            UPDATE daily_exercises
            SET name = ?, muscle_tag = ?, target_sets = ?, completed_sets = ?,
                target_reps = ?, weight_kg = ?, status = ?, notes = ?
            WHERE id = ?
            """,
            (
                body.name.strip() if body.name is not None else current["name"],
                body.muscle_tag.strip() if body.muscle_tag is not None else current["muscle_tag"],
                target_sets,
                completed_sets,
                body.target_reps.strip()
                if body.target_reps is not None
                else current["target_reps"],
                body.weight_kg if body.weight_kg is not None else current["weight_kg"],
                new_status,
                body.notes if body.notes is not None else current["notes"],
                exercise_id,
            ),
        )
        conn.execute(
            "UPDATE daily_logs SET updated_at = ? WHERE log_date = ?",
            (utc_now_iso(), current["log_date"]),
        )
        updated = conn.execute(
            "SELECT * FROM daily_exercises WHERE id = ?",
            (exercise_id,),
        ).fetchone()
        assert updated is not None
        sets_map = _fetch_sets_map(conn, [exercise_id])
        return _row_to_daily_exercise(updated, sets_map.get(exercise_id, []))

    return await run_db(_db_path(request), _update)


def _sync_exercise_from_sets(conn: sqlite3.Connection, exercise_id: int) -> DailyExerciseOut:
    current = conn.execute(
        "SELECT * FROM daily_exercises WHERE id = ?",
        (exercise_id,),
    ).fetchone()
    assert current is not None
    done_count = conn.execute(
        "SELECT COUNT(*) FROM daily_exercise_sets WHERE daily_exercise_id = ? AND completed = 1",
        (exercise_id,),
    ).fetchone()[0]
    new_status = current["status"]
    if done_count >= current["target_sets"]:
        new_status = "completed"
    elif new_status != "skipped":
        new_status = "pending"

    conn.execute(
        "UPDATE daily_exercises SET completed_sets = ?, status = ? WHERE id = ?",
        (done_count, new_status, exercise_id),
    )
    conn.execute(
        "UPDATE daily_logs SET updated_at = ? WHERE log_date = ?",
        (utc_now_iso(), current["log_date"]),
    )
    updated = conn.execute(
        "SELECT * FROM daily_exercises WHERE id = ?",
        (exercise_id,),
    ).fetchone()
    assert updated is not None
    sets_map = _fetch_sets_map(conn, [exercise_id])
    return _row_to_daily_exercise(updated, sets_map.get(exercise_id, []))


@router.put("/exercises/{exercise_id}/sets/{set_number}")
async def upsert_exercise_set(
    request: Request,
    exercise_id: int,
    set_number: Annotated[int, ApiPath(ge=1, le=30)],
    body: ExerciseSetLogUpsert,
) -> DailyExerciseOut:
    """Log or update actual reps and weight performed for a specific set."""

    def _upsert(conn: sqlite3.Connection) -> DailyExerciseOut:
        exists = conn.execute(
            "SELECT 1 FROM daily_exercises WHERE id = ?",
            (exercise_id,),
        ).fetchone()
        if exists is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Daily exercise not found"
            )
        conn.execute(
            """
            INSERT INTO daily_exercise_sets (
                daily_exercise_id, set_number, actual_reps, actual_weight_kg,
                completed, is_drop_set
            ) VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(daily_exercise_id, set_number) DO UPDATE SET
                actual_reps = excluded.actual_reps,
                actual_weight_kg = excluded.actual_weight_kg,
                completed = excluded.completed,
                is_drop_set = excluded.is_drop_set
            """,
            (
                exercise_id,
                set_number,
                body.actual_reps,
                body.actual_weight_kg,
                int(body.completed),
                int(body.is_drop_set),
            ),
        )
        set_row = conn.execute(
            "SELECT id FROM daily_exercise_sets WHERE daily_exercise_id = ? AND set_number = ?",
            (exercise_id, set_number),
        ).fetchone()
        assert set_row is not None
        set_log_id = set_row["id"]

        if body.drops is not None:
            conn.execute(
                "DELETE FROM daily_exercise_set_drops WHERE set_log_id = ?",
                (set_log_id,),
            )
            if body.is_drop_set and body.drops:
                conn.executemany(
                    """
                    INSERT INTO daily_exercise_set_drops (
                        set_log_id, drop_order, actual_reps, actual_weight_kg
                    ) VALUES (?, ?, ?, ?)
                    """,
                    [
                        (set_log_id, idx, drop.actual_reps, drop.actual_weight_kg)
                        for idx, drop in enumerate(body.drops, start=1)
                    ],
                )
        elif not body.is_drop_set:
            conn.execute(
                "DELETE FROM daily_exercise_set_drops WHERE set_log_id = ?",
                (set_log_id,),
            )
        return _sync_exercise_from_sets(conn, exercise_id)

    return await run_db(_db_path(request), _upsert)


@router.delete("/exercises/{exercise_id}/sets/{set_number}")
async def delete_exercise_set(
    request: Request,
    exercise_id: int,
    set_number: Annotated[int, ApiPath(ge=1, le=30)],
) -> DailyExerciseOut:
    """Remove a logged set entry and recompute exercise completion."""

    def _delete(conn: sqlite3.Connection) -> DailyExerciseOut:
        exists = conn.execute(
            "SELECT 1 FROM daily_exercises WHERE id = ?",
            (exercise_id,),
        ).fetchone()
        if exists is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Daily exercise not found"
            )
        conn.execute(
            "DELETE FROM daily_exercise_sets WHERE daily_exercise_id = ? AND set_number = ?",
            (exercise_id, set_number),
        )
        return _sync_exercise_from_sets(conn, exercise_id)

    return await run_db(_db_path(request), _delete)


@router.delete("/exercises/{exercise_id}")
async def delete_daily_exercise(request: Request, exercise_id: int) -> DailyWorkoutOut:
    """Delete an exercise from a day's log and re-compact positions."""

    def _delete(conn: sqlite3.Connection) -> DailyWorkoutOut:
        current = conn.execute(
            "SELECT log_date FROM daily_exercises WHERE id = ?",
            (exercise_id,),
        ).fetchone()
        if current is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Daily exercise not found"
            )

        log_date = current["log_date"]
        conn.execute("DELETE FROM daily_exercises WHERE id = ?", (exercise_id,))
        _compact_daily_positions(conn, log_date)
        return fetch_daily_workout(conn, log_date)

    return await run_db(_db_path(request), _delete)


@router.put("/{log_date}/exercises/reorder")
async def reorder_daily_exercises(
    request: Request,
    log_date: str,
    body: ReorderRequest,
) -> DailyWorkoutOut:
    """Reorder exercises in a day's workout."""
    _parse_date(log_date)

    def _reorder(conn: sqlite3.Connection) -> DailyWorkoutOut:
        ensure_daily_log(conn, log_date)
        existing_rows = conn.execute(
            "SELECT id FROM daily_exercises WHERE log_date = ?",
            (log_date,),
        ).fetchall()
        existing_ids = {row["id"] for row in existing_rows}
        if set(body.exercise_ids) != existing_ids or len(body.exercise_ids) != len(existing_ids):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="exercise_ids must match all exercises for the day",
            )

        for position, exercise_id in enumerate(body.exercise_ids, start=1):
            conn.execute(
                "UPDATE daily_exercises SET position = ? WHERE id = ?",
                (position, exercise_id),
            )
        return fetch_daily_workout(conn, log_date)

    return await run_db(_db_path(request), _reorder)
