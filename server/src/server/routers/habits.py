import re
import sqlite3
from datetime import date
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, status

from server.db import ensure_daily_log, run_db, utc_now_iso
from server.schemas import (
    DailyScoreOut,
    HabitEventCreate,
    PointRuleCreate,
    PointRuleOut,
    PointRuleUpdate,
)
from server.scoring import compute_daily_score, fetch_point_rules

router = APIRouter(prefix="/api/v1/points", tags=["points"])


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


def _slugify(title: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", title.lower()).strip("_")
    return cleaned[:48] or "custom_rule"


@router.get("/rules")
async def list_rules(request: Request) -> list[PointRuleOut]:
    """List all positive habit and penalty point rules."""
    return await run_db(_db_path(request), fetch_point_rules)


@router.post("/rules", status_code=status.HTTP_201_CREATED)
async def create_rule(request: Request, body: PointRuleCreate) -> PointRuleOut:
    """Create a custom positive habit or negative penalty rule."""

    def _create(conn: sqlite3.Connection) -> PointRuleOut:
        base_slug = _slugify(body.title)
        slug = base_slug
        suffix = 1
        while conn.execute("SELECT 1 FROM point_rules WHERE slug = ?", (slug,)).fetchone():
            suffix += 1
            slug = f"{base_slug}_{suffix}"

        points = -abs(body.points) if body.category == "penalty" else abs(body.points)
        cursor = conn.execute(
            """
            INSERT INTO point_rules (slug, title, description, category, points, is_system, active)
            VALUES (?, ?, ?, ?, ?, 0, 1)
            """,
            (slug, body.title.strip(), body.description.strip(), body.category, points),
        )
        row = conn.execute(
            "SELECT * FROM point_rules WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()
        assert row is not None
        return PointRuleOut(
            id=row["id"],
            slug=row["slug"],
            title=row["title"],
            description=row["description"],
            category=row["category"],
            points=row["points"],
            is_system=bool(row["is_system"]),
            active=bool(row["active"]),
        )

    return await run_db(_db_path(request), _create)


@router.patch("/rules/{rule_id}")
async def update_rule(
    request: Request,
    rule_id: int,
    body: PointRuleUpdate,
) -> PointRuleOut:
    """Edit points or status for an existing scoring rule."""

    def _update(conn: sqlite3.Connection) -> PointRuleOut:
        current = conn.execute(
            "SELECT * FROM point_rules WHERE id = ?",
            (rule_id,),
        ).fetchone()
        if current is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Point rule not found"
            )

        conn.execute(
            """
            UPDATE point_rules
            SET title = ?, description = ?, points = ?, active = ?
            WHERE id = ?
            """,
            (
                body.title.strip() if body.title is not None else current["title"],
                body.description.strip()
                if body.description is not None
                else current["description"],
                body.points if body.points is not None else current["points"],
                int(body.active) if body.active is not None else current["active"],
                rule_id,
            ),
        )
        row = conn.execute("SELECT * FROM point_rules WHERE id = ?", (rule_id,)).fetchone()
        assert row is not None
        return PointRuleOut(
            id=row["id"],
            slug=row["slug"],
            title=row["title"],
            description=row["description"],
            category=row["category"],
            points=row["points"],
            is_system=bool(row["is_system"]),
            active=bool(row["active"]),
        )

    return await run_db(_db_path(request), _update)


@router.get("/{log_date}")
async def get_daily_score(request: Request, log_date: str) -> DailyScoreOut:
    """Return itemized daily score breakdown and logged events for log_date."""
    _validate_date(log_date)
    return await run_db(_db_path(request), lambda conn: compute_daily_score(conn, log_date))


@router.post("/{log_date}/events", status_code=status.HTTP_201_CREATED)
async def log_habit_event(
    request: Request,
    log_date: str,
    body: HabitEventCreate,
) -> DailyScoreOut:
    """Log a habit win or penalty event (e.g. cold shower, missed item -5, relapse -1000)."""
    _validate_date(log_date)

    def _insert(conn: sqlite3.Connection) -> DailyScoreOut:
        ensure_daily_log(conn, log_date)
        rule: sqlite3.Row | None = None
        if body.rule_id is not None:
            rule = conn.execute(
                "SELECT * FROM point_rules WHERE id = ?", (body.rule_id,)
            ).fetchone()
        elif body.slug is not None:
            rule = conn.execute("SELECT * FROM point_rules WHERE slug = ?", (body.slug,)).fetchone()

        if rule is not None:
            rule_id = rule["id"]
            slug = rule["slug"]
            title = body.title.strip() if body.title else rule["title"]
            points = body.points if body.points is not None else rule["points"]
        else:
            if body.title is None or body.points is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Provide rule_id/slug or custom title and points",
                )
            rule_id = None
            slug = body.slug or _slugify(body.title)
            title = body.title.strip()
            points = body.points

        conn.execute(
            """
            INSERT INTO habit_events (log_date, rule_id, slug, title, points, note, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (log_date, rule_id, slug, title, points, body.note.strip(), utc_now_iso()),
        )
        return compute_daily_score(conn, log_date)

    return await run_db(_db_path(request), _insert)


@router.delete("/events/{event_id}")
async def delete_habit_event(request: Request, event_id: int) -> DailyScoreOut:
    """Remove a logged habit or penalty event and recompute the day's score."""

    def _delete(conn: sqlite3.Connection) -> DailyScoreOut:
        row = conn.execute(
            "SELECT log_date FROM habit_events WHERE id = ?",
            (event_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Habit event not found"
            )
        log_date = row["log_date"]
        conn.execute("DELETE FROM habit_events WHERE id = ?", (event_id,))
        return compute_daily_score(conn, log_date)

    return await run_db(_db_path(request), _delete)
