import sqlite3
from datetime import date
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, HTTPException, Request, status
from fastapi import Path as ApiPath

from server.db import run_db, utc_now_iso
from server.schemas import (
    ReorderRequest,
    SplitExerciseCreate,
    SplitExerciseOut,
    SplitExerciseUpdate,
    WeeklySplitOut,
    WeeklySplitUpdate,
)

router = APIRouter(prefix="/api/v1/splits", tags=["splits"])


def _db_path(request: Request) -> Path:
    return request.app.state.settings.db_path


def _row_to_exercise(row: sqlite3.Row) -> SplitExerciseOut:
    return SplitExerciseOut(
        id=row["id"],
        weekday=row["weekday"],
        position=row["position"],
        name=row["name"],
        muscle_tag=row["muscle_tag"],
        target_sets=row["target_sets"],
        target_reps=row["target_reps"],
        target_weight_kg=row["target_weight_kg"],
    )


def _fetch_split_day(conn: sqlite3.Connection, weekday: int) -> WeeklySplitOut:
    split = conn.execute(
        "SELECT * FROM weekly_splits WHERE weekday = ?",
        (weekday,),
    ).fetchone()
    if split is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weekday not found")

    exercises = conn.execute(
        """
        SELECT * FROM split_exercises
        WHERE weekday = ?
        ORDER BY position ASC, id ASC
        """,
        (weekday,),
    ).fetchall()

    return WeeklySplitOut(
        weekday=split["weekday"],
        day_name=split["day_name"],
        muscle_group=split["muscle_group"],
        is_rest_day=bool(split["is_rest_day"]),
        warmup_plan=split["warmup_plan"],
        notes=split["notes"],
        exercises=[_row_to_exercise(row) for row in exercises],
    )


def _compact_positions(conn: sqlite3.Connection, weekday: int) -> None:
    rows = conn.execute(
        "SELECT id FROM split_exercises WHERE weekday = ? ORDER BY position ASC, id ASC",
        (weekday,),
    ).fetchall()
    for index, row in enumerate(rows, start=1):
        conn.execute(
            "UPDATE split_exercises SET position = ? WHERE id = ?",
            (index, row["id"]),
        )


def _sync_split_to_active_logs(
    conn: sqlite3.Connection,
    weekday: int,
    *,
    renamed_from: tuple[str, str] | None = None,
) -> None:
    """Propagate weekly split edits to today's and future matching daily logs.

    Past dates are untouched to preserve workout history, and already-logged
    set progress on matching exercises is preserved.
    """
    split = conn.execute(
        "SELECT * FROM weekly_splits WHERE weekday = ?",
        (weekday,),
    ).fetchone()
    if split is None:
        return

    today_iso = date.today().isoformat()
    log_rows = conn.execute(
        "SELECT * FROM daily_logs WHERE log_date >= ?",
        (today_iso,),
    ).fetchall()
    matching_logs = [
        row for row in log_rows if date.fromisoformat(row["log_date"]).weekday() == weekday
    ]
    if not matching_logs:
        return

    templates = conn.execute(
        """
        SELECT * FROM split_exercises
        WHERE weekday = ?
        ORDER BY position ASC, id ASC
        """,
        (weekday,),
    ).fetchall()
    template_names = {t["name"].strip().lower() for t in templates}

    for log in matching_logs:
        log_date = log["log_date"]
        new_gym_status = log["gym_status"]
        if new_gym_status in ("planned", "rest"):
            new_gym_status = "rest" if split["is_rest_day"] else "planned"

        conn.execute(
            """
            UPDATE daily_logs
            SET muscle_group = ?, warmup_notes = ?, gym_status = ?, updated_at = ?
            WHERE log_date = ?
            """,
            (
                split["muscle_group"],
                split["warmup_plan"],
                new_gym_status,
                utc_now_iso(),
                log_date,
            ),
        )

        # Rename in-place first so existing set_logs remain attached.
        if renamed_from is not None:
            old_name, new_name = renamed_from
            if old_name.lower() != new_name.lower():
                conn.execute(
                    """
                    UPDATE daily_exercises
                    SET name = ?
                    WHERE log_date = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?))
                    """,
                    (new_name, log_date, old_name),
                )

        existing_rows = conn.execute(
            "SELECT * FROM daily_exercises WHERE log_date = ? ORDER BY position ASC, id ASC",
            (log_date,),
        ).fetchall()
        existing_by_name = {row["name"].strip().lower(): row for row in existing_rows}

        for template in templates:
            key = template["name"].strip().lower()
            existing = existing_by_name.get(key)
            if existing is not None:
                status_val = existing["status"]
                if status_val != "skipped":
                    status_val = (
                        "completed"
                        if existing["completed_sets"] >= template["target_sets"]
                        else "pending"
                    )
                conn.execute(
                    """
                    UPDATE daily_exercises
                    SET position = ?, muscle_tag = ?, target_sets = ?,
                        target_reps = ?, weight_kg = ?, status = ?
                    WHERE id = ?
                    """,
                    (
                        template["position"],
                        template["muscle_tag"],
                        template["target_sets"],
                        template["target_reps"],
                        template["target_weight_kg"],
                        status_val,
                        existing["id"],
                    ),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO daily_exercises (
                        log_date, position, name, muscle_tag, target_sets, completed_sets,
                        target_reps, weight_kg, status, notes
                    ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'pending', '')
                    """,
                    (
                        log_date,
                        template["position"],
                        template["name"],
                        template["muscle_tag"],
                        template["target_sets"],
                        template["target_reps"],
                        template["target_weight_kg"],
                    ),
                )

        # Remove exercises deleted from the plan only if no sets were logged yet.
        for row in existing_rows:
            if row["name"].strip().lower() not in template_names and row["completed_sets"] == 0:
                has_sets = conn.execute(
                    "SELECT 1 FROM daily_exercise_sets WHERE daily_exercise_id = ? LIMIT 1",
                    (row["id"],),
                ).fetchone()
                if has_sets is None:
                    conn.execute("DELETE FROM daily_exercises WHERE id = ?", (row["id"],))


@router.get("")
async def list_weekly_splits(request: Request) -> list[WeeklySplitOut]:
    """Return the full Monday-Sunday workout split with ordered template exercises."""

    def _query(conn: sqlite3.Connection) -> list[WeeklySplitOut]:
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

    return await run_db(_db_path(request), _query)


@router.put("/{weekday}")
async def update_weekly_split(
    request: Request,
    weekday: Annotated[int, ApiPath(ge=0, le=6)],
    body: WeeklySplitUpdate,
) -> WeeklySplitOut:
    """Update muscle group focus, rest day status, or warm-up plan for a weekday."""

    def _update(conn: sqlite3.Connection) -> WeeklySplitOut:
        current = conn.execute(
            "SELECT * FROM weekly_splits WHERE weekday = ?",
            (weekday,),
        ).fetchone()
        if current is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weekday not found")

        conn.execute(
            """
            UPDATE weekly_splits
            SET muscle_group = ?, is_rest_day = ?, warmup_plan = ?, notes = ?
            WHERE weekday = ?
            """,
            (
                body.muscle_group if body.muscle_group is not None else current["muscle_group"],
                int(body.is_rest_day) if body.is_rest_day is not None else current["is_rest_day"],
                body.warmup_plan if body.warmup_plan is not None else current["warmup_plan"],
                body.notes if body.notes is not None else current["notes"],
                weekday,
            ),
        )
        _sync_split_to_active_logs(conn, weekday)
        return _fetch_split_day(conn, weekday)

    return await run_db(_db_path(request), _update)


@router.post("/{weekday}/exercises", status_code=status.HTTP_201_CREATED)
async def add_split_exercise(
    request: Request,
    weekday: Annotated[int, ApiPath(ge=0, le=6)],
    body: SplitExerciseCreate,
) -> WeeklySplitOut:
    """Append a template exercise to a weekday split."""

    def _insert(conn: sqlite3.Connection) -> WeeklySplitOut:
        max_pos = conn.execute(
            "SELECT COALESCE(MAX(position), 0) FROM split_exercises WHERE weekday = ?",
            (weekday,),
        ).fetchone()[0]
        conn.execute(
            """
            INSERT INTO split_exercises (
                weekday, position, name, muscle_tag, target_sets, target_reps, target_weight_kg
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                weekday,
                max_pos + 1,
                body.name.strip(),
                body.muscle_tag.strip(),
                body.target_sets,
                body.target_reps.strip(),
                body.target_weight_kg,
            ),
        )
        _sync_split_to_active_logs(conn, weekday)
        return _fetch_split_day(conn, weekday)

    return await run_db(_db_path(request), _insert)


@router.patch("/exercises/{exercise_id}")
async def update_split_exercise(
    request: Request,
    exercise_id: int,
    body: SplitExerciseUpdate,
) -> SplitExerciseOut:
    """Update a template exercise's sets, reps, weight, or name."""

    def _update(conn: sqlite3.Connection) -> SplitExerciseOut:
        current = conn.execute(
            "SELECT * FROM split_exercises WHERE id = ?",
            (exercise_id,),
        ).fetchone()
        if current is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Template exercise not found"
            )

        conn.execute(
            """
            UPDATE split_exercises
            SET name = ?, muscle_tag = ?, target_sets = ?, target_reps = ?, target_weight_kg = ?
            WHERE id = ?
            """,
            (
                body.name.strip() if body.name is not None else current["name"],
                body.muscle_tag.strip() if body.muscle_tag is not None else current["muscle_tag"],
                body.target_sets if body.target_sets is not None else current["target_sets"],
                body.target_reps.strip()
                if body.target_reps is not None
                else current["target_reps"],
                body.target_weight_kg
                if body.target_weight_kg is not None
                else current["target_weight_kg"],
                exercise_id,
            ),
        )
        updated = conn.execute(
            "SELECT * FROM split_exercises WHERE id = ?",
            (exercise_id,),
        ).fetchone()
        assert updated is not None
        _sync_split_to_active_logs(
            conn,
            current["weekday"],
            renamed_from=(current["name"], updated["name"]),
        )
        return _row_to_exercise(updated)

    return await run_db(_db_path(request), _update)


@router.delete("/exercises/{exercise_id}")
async def delete_split_exercise(request: Request, exercise_id: int) -> WeeklySplitOut:
    """Delete a template exercise and re-compact exercise order."""

    def _delete(conn: sqlite3.Connection) -> WeeklySplitOut:
        current = conn.execute(
            "SELECT weekday FROM split_exercises WHERE id = ?",
            (exercise_id,),
        ).fetchone()
        if current is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Template exercise not found"
            )

        weekday = current["weekday"]
        conn.execute("DELETE FROM split_exercises WHERE id = ?", (exercise_id,))
        _compact_positions(conn, weekday)
        _sync_split_to_active_logs(conn, weekday)
        return _fetch_split_day(conn, weekday)

    return await run_db(_db_path(request), _delete)


@router.put("/{weekday}/exercises/reorder")
async def reorder_split_exercises(
    request: Request,
    weekday: Annotated[int, ApiPath(ge=0, le=6)],
    body: ReorderRequest,
) -> WeeklySplitOut:
    """Reorder exercises for a weekday to choose which exercise comes first."""

    def _reorder(conn: sqlite3.Connection) -> WeeklySplitOut:
        existing_rows = conn.execute(
            "SELECT id FROM split_exercises WHERE weekday = ?",
            (weekday,),
        ).fetchall()
        existing_ids = {row["id"] for row in existing_rows}
        if set(body.exercise_ids) != existing_ids or len(body.exercise_ids) != len(existing_ids):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="exercise_ids must match all exercises for the weekday",
            )

        for position, exercise_id in enumerate(body.exercise_ids, start=1):
            conn.execute(
                "UPDATE split_exercises SET position = ? WHERE id = ?",
                (position, exercise_id),
            )
        _sync_split_to_active_logs(conn, weekday)
        return _fetch_split_day(conn, weekday)

    return await run_db(_db_path(request), _reorder)


@router.post("/{weekday}/sync")
async def sync_split_day(
    request: Request,
    weekday: Annotated[int, ApiPath(ge=0, le=6)],
) -> WeeklySplitOut:
    """Explicitly sync a weekday's exercises to today's and future matching logs."""

    def _sync(conn: sqlite3.Connection) -> WeeklySplitOut:
        _sync_split_to_active_logs(conn, weekday)
        return _fetch_split_day(conn, weekday)

    return await run_db(_db_path(request), _sync)
