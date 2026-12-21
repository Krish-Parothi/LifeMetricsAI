import sqlite3
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, HTTPException, Request, status
from fastapi import Path as ApiPath

from server.db import run_db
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
        return _fetch_split_day(conn, weekday)

    return await run_db(_db_path(request), _reorder)
