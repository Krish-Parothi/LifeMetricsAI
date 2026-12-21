import sqlite3
from datetime import date
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, status

from server.db import ensure_daily_log, run_db, utc_now_iso
from server.schemas import (
    DailyNutritionOut,
    MacroTotals,
    MealEntryCreate,
    MealEntryOut,
    NutritionTargetsOut,
    NutritionTargetsUpdate,
)

router = APIRouter(prefix="/api/v1/nutrition", tags=["nutrition"])


def _db_path(request: Request) -> Path:
    return request.app.state.settings.db_path


def _validate_date(log_date: str) -> None:
    try:
        date.fromisoformat(log_date)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid date format, expected YYYY-MM-DD",
        ) from exc


def fetch_nutrition_targets(conn: sqlite3.Connection) -> NutritionTargetsOut:
    """Return global daily nutrition targets."""
    row = conn.execute("SELECT * FROM nutrition_targets WHERE id = 1").fetchone()
    assert row is not None
    return NutritionTargetsOut(
        calories_kcal=row["calories_kcal"],
        protein_g=row["protein_g"],
        carbs_g=row["carbs_g"],
        fat_g=row["fat_g"],
        fiber_g=row["fiber_g"],
        water_ml=row["water_ml"],
    )


def fetch_daily_nutrition(conn: sqlite3.Connection, log_date: str) -> DailyNutritionOut:
    """Return daily nutrition totals, targets, completion flags, and meal entries."""
    _validate_date(log_date)
    ensure_daily_log(conn, log_date)
    targets = fetch_nutrition_targets(conn)
    rows = conn.execute(
        "SELECT * FROM meal_entries WHERE log_date = ? ORDER BY id DESC",
        (log_date,),
    ).fetchall()

    entries = [
        MealEntryOut(
            id=row["id"],
            log_date=row["log_date"],
            meal_type=row["meal_type"],
            name=row["name"],
            calories_kcal=row["calories_kcal"],
            protein_g=row["protein_g"],
            carbs_g=row["carbs_g"],
            fat_g=row["fat_g"],
            fiber_g=row["fiber_g"],
            water_ml=row["water_ml"],
            micronutrients=row["micronutrients"],
            created_at=row["created_at"],
        )
        for row in rows
    ]

    totals = MacroTotals(
        calories_kcal=round(sum(entry.calories_kcal for entry in entries), 1),
        protein_g=round(sum(entry.protein_g for entry in entries), 1),
        carbs_g=round(sum(entry.carbs_g for entry in entries), 1),
        fat_g=round(sum(entry.fat_g for entry in entries), 1),
        fiber_g=round(sum(entry.fiber_g for entry in entries), 1),
        water_ml=sum(entry.water_ml for entry in entries),
    )

    protein_pct = (
        round((totals.protein_g / targets.protein_g) * 100, 1) if targets.protein_g > 0 else 0.0
    )
    calories_pct = (
        round((totals.calories_kcal / targets.calories_kcal) * 100, 1)
        if targets.calories_kcal > 0
        else 0.0
    )
    water_pct = (
        round((totals.water_ml / targets.water_ml) * 100, 1) if targets.water_ml > 0 else 0.0
    )

    return DailyNutritionOut(
        log_date=log_date,
        targets=targets,
        totals=totals,
        protein_pct=protein_pct,
        calories_pct=calories_pct,
        water_pct=water_pct,
        protein_goal_hit=totals.protein_g >= targets.protein_g,
        hydration_goal_hit=totals.water_ml >= int(targets.water_ml * 0.8),
        entries=entries,
    )


@router.get("/targets")
async def get_targets(request: Request) -> NutritionTargetsOut:
    """Return daily nutrition and hydration targets."""
    return await run_db(_db_path(request), fetch_nutrition_targets)


@router.put("/targets")
async def update_targets(
    request: Request,
    body: NutritionTargetsUpdate,
) -> NutritionTargetsOut:
    """Update daily nutrition and hydration targets."""

    def _update(conn: sqlite3.Connection) -> NutritionTargetsOut:
        current = fetch_nutrition_targets(conn)
        conn.execute(
            """
            UPDATE nutrition_targets
            SET calories_kcal = ?, protein_g = ?, carbs_g = ?,
                fat_g = ?, fiber_g = ?, water_ml = ?
            WHERE id = 1
            """,
            (
                body.calories_kcal if body.calories_kcal is not None else current.calories_kcal,
                body.protein_g if body.protein_g is not None else current.protein_g,
                body.carbs_g if body.carbs_g is not None else current.carbs_g,
                body.fat_g if body.fat_g is not None else current.fat_g,
                body.fiber_g if body.fiber_g is not None else current.fiber_g,
                body.water_ml if body.water_ml is not None else current.water_ml,
            ),
        )
        return fetch_nutrition_targets(conn)

    return await run_db(_db_path(request), _update)


@router.get("/{log_date}")
async def get_daily_nutrition(request: Request, log_date: str) -> DailyNutritionOut:
    """Return daily nutrition totals and meal log for log_date."""
    _validate_date(log_date)
    return await run_db(_db_path(request), lambda conn: fetch_daily_nutrition(conn, log_date))


@router.post("/{log_date}/meals", status_code=status.HTTP_201_CREATED)
async def add_meal_entry(
    request: Request,
    log_date: str,
    body: MealEntryCreate,
) -> DailyNutritionOut:
    """Log a meal, shake, hydration, or supplement entry for log_date."""
    _validate_date(log_date)

    def _insert(conn: sqlite3.Connection) -> DailyNutritionOut:
        ensure_daily_log(conn, log_date)
        conn.execute(
            """
            INSERT INTO meal_entries (
                log_date, meal_type, name, calories_kcal, protein_g,
                carbs_g, fat_g, fiber_g, water_ml, micronutrients, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                log_date,
                body.meal_type,
                body.name.strip(),
                body.calories_kcal,
                body.protein_g,
                body.carbs_g,
                body.fat_g,
                body.fiber_g,
                body.water_ml,
                body.micronutrients.strip(),
                utc_now_iso(),
            ),
        )
        return fetch_daily_nutrition(conn, log_date)

    return await run_db(_db_path(request), _insert)


@router.delete("/meals/{meal_id}")
async def delete_meal_entry(request: Request, meal_id: int) -> DailyNutritionOut:
    """Remove a logged meal entry and return updated daily nutrition totals."""

    def _delete(conn: sqlite3.Connection) -> DailyNutritionOut:
        row = conn.execute(
            "SELECT log_date FROM meal_entries WHERE id = ?",
            (meal_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Meal entry not found"
            )
        log_date = row["log_date"]
        conn.execute("DELETE FROM meal_entries WHERE id = ?", (meal_id,))
        return fetch_daily_nutrition(conn, log_date)

    return await run_db(_db_path(request), _delete)
