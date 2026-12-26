import sqlite3
from collections.abc import Callable
from contextlib import contextmanager
from datetime import UTC, date, datetime
from pathlib import Path

import anyio

_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS weekly_splits (
    weekday INTEGER PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
    day_name TEXT NOT NULL,
    muscle_group TEXT NOT NULL,
    is_rest_day INTEGER NOT NULL DEFAULT 0,
    warmup_plan TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS split_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    weekday INTEGER NOT NULL REFERENCES weekly_splits(weekday) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    muscle_tag TEXT NOT NULL DEFAULT '',
    target_sets INTEGER NOT NULL DEFAULT 3,
    target_reps TEXT NOT NULL DEFAULT '8-12',
    target_weight_kg REAL NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_split_exercises_weekday
    ON split_exercises(weekday, position);

CREATE TABLE IF NOT EXISTS daily_logs (
    log_date TEXT PRIMARY KEY,
    muscle_group TEXT NOT NULL,
    gym_status TEXT NOT NULL DEFAULT 'planned'
        CHECK (gym_status IN ('planned', 'attended', 'rest', 'missed')),
    warmup_done INTEGER NOT NULL DEFAULT 0,
    warmup_notes TEXT NOT NULL DEFAULT '',
    workout_notes TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    log_date TEXT NOT NULL REFERENCES daily_logs(log_date) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    muscle_tag TEXT NOT NULL DEFAULT '',
    target_sets INTEGER NOT NULL DEFAULT 3,
    completed_sets INTEGER NOT NULL DEFAULT 0,
    target_reps TEXT NOT NULL DEFAULT '8-12',
    weight_kg REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'completed', 'skipped')),
    notes TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_daily_exercises_date
    ON daily_exercises(log_date, position);

CREATE TABLE IF NOT EXISTS daily_exercise_sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    daily_exercise_id INTEGER NOT NULL REFERENCES daily_exercises(id) ON DELETE CASCADE,
    set_number INTEGER NOT NULL CHECK (set_number >= 1 AND set_number <= 30),
    actual_reps INTEGER NOT NULL DEFAULT 0 CHECK (actual_reps >= 0 AND actual_reps <= 500),
    actual_weight_kg REAL NOT NULL DEFAULT 0 CHECK (actual_weight_kg >= 0),
    completed INTEGER NOT NULL DEFAULT 1,
    is_drop_set INTEGER NOT NULL DEFAULT 0,
    UNIQUE(daily_exercise_id, set_number)
);

CREATE INDEX IF NOT EXISTS idx_daily_exercise_sets_ex
    ON daily_exercise_sets(daily_exercise_id, set_number);

CREATE TABLE IF NOT EXISTS daily_exercise_set_drops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    set_log_id INTEGER NOT NULL REFERENCES daily_exercise_sets(id) ON DELETE CASCADE,
    drop_order INTEGER NOT NULL CHECK (drop_order >= 1 AND drop_order <= 20),
    actual_reps INTEGER NOT NULL DEFAULT 0 CHECK (actual_reps >= 0 AND actual_reps <= 500),
    actual_weight_kg REAL NOT NULL DEFAULT 0 CHECK (actual_weight_kg >= 0)
);

CREATE INDEX IF NOT EXISTS idx_daily_set_drops_set
    ON daily_exercise_set_drops(set_log_id, drop_order);

CREATE TABLE IF NOT EXISTS nutrition_targets (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    calories_kcal INTEGER NOT NULL DEFAULT 2400,
    protein_g REAL NOT NULL DEFAULT 160,
    carbs_g REAL NOT NULL DEFAULT 250,
    fat_g REAL NOT NULL DEFAULT 70,
    fiber_g REAL NOT NULL DEFAULT 32,
    water_ml INTEGER NOT NULL DEFAULT 3500
);

CREATE TABLE IF NOT EXISTS meal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    log_date TEXT NOT NULL REFERENCES daily_logs(log_date) ON DELETE CASCADE,
    meal_type TEXT NOT NULL DEFAULT 'meal'
        CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack', 'shake', 'supplement')),
    name TEXT NOT NULL,
    calories_kcal REAL NOT NULL DEFAULT 0,
    protein_g REAL NOT NULL DEFAULT 0,
    carbs_g REAL NOT NULL DEFAULT 0,
    fat_g REAL NOT NULL DEFAULT 0,
    fiber_g REAL NOT NULL DEFAULT 0,
    water_ml INTEGER NOT NULL DEFAULT 0,
    micronutrients TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_meal_entries_date
    ON meal_entries(log_date, id);

CREATE TABLE IF NOT EXISTS point_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL CHECK (category IN ('protocol', 'habit', 'penalty')),
    points INTEGER NOT NULL,
    is_system INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS habit_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    log_date TEXT NOT NULL REFERENCES daily_logs(log_date) ON DELETE CASCADE,
    rule_id INTEGER REFERENCES point_rules(id) ON DELETE SET NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    points INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_habit_events_date
    ON habit_events(log_date, id);
"""

_DEFAULT_SPLITS: list[tuple[int, str, str, int, str, str]] = [
    (
        0,
        "Monday",
        "Chest & Triceps",
        0,
        "5 min incline walk + shoulder dislocates + 2 light bench ramp-up sets",
        "Heavy push opener — prioritize progressive overload on flat press.",
    ),
    (
        1,
        "Tuesday",
        "Back & Biceps",
        0,
        "5 min rower + scapular pull-ups + band pull-aparts",
        "Full stretch on lats and controlled eccentrics.",
    ),
    (
        2,
        "Wednesday",
        "Legs & Shoulders",
        0,
        "5 min bike + hip 90/90s + ankle mobility + shoulder dislocates",
        "Legs first, then shoulders with controlled reps.",
    ),
    (
        3,
        "Thursday",
        "Shoulders & Traps",
        0,
        "Arm circles + external rotations + light lateral raise activation",
        "Keep traps relaxed during lateral raises.",
    ),
    (
        4,
        "Friday",
        "Back & Biceps",
        0,
        "5 min rower + scapular pull-ups + band pull-aparts",
        "Heavy rows and controlled bicep work to close the week.",
    ),
    (
        5,
        "Saturday",
        "Shoulders & Legs",
        0,
        "Arm circles + external rotations + hip mobility + leg swings",
        "Shoulders first, then quads, hamstrings, glutes, and calves.",
    ),
    (
        6,
        "Sunday",
        "Active Recovery / Rest",
        1,
        "15 min outdoor walk + full-body foam rolling & stretching",
        "Sleep, hydration, and meal prep for Monday.",
    ),
]

_DEFAULT_EXERCISES: list[tuple[int, int, str, str, int, str, float]] = [
    # Monday - Chest & Triceps
    (0, 1, "Incline Dumbbell Press", "Upper Chest", 6, "8-10", 30.0),
    (0, 2, "Pec-Deck Fly", "Middle Chest", 5, "8-12", 25.0),
    (0, 3, "Cable Chest Fly", "Lower Chest", 5, "8-12", 25.0),
    (0, 4, "Straight-Bar Cable Pushdown", "Triceps", 3, "10-12", 25.0),
    (0, 5, "Overhead Rope Tricep Extension", "Triceps", 3, "10-12", 22.5),
    (0, 6, "EZ-Bar Skull Crusher", "Triceps", 3, "8-12", 25.0),
    # Tuesday - Back & Biceps
    (1, 1, "Lat Pulldown", "Lats", 4, "8-12", 45.0),
    (1, 2, "Seated Cable Row", "Mid Back", 4, "8-12", 45.0),
    (1, 3, "Bent-Over High Cable Row", "Upper Back", 3, "10-12", 35.0),
    (1, 4, "Back Hyperextension", "Lower Back", 3, "12-15", 0.0),
    (1, 5, "Barbell / EZ-Bar Bicep Curl", "Biceps", 3, "8-12", 25.0),
    (1, 6, "Hammer Curls", "Brachialis", 3, "10-12", 14.0),
    (1, 7, "Preacher Curls", "Biceps", 3, "10-12", 22.5),
    # Wednesday - Legs & Shoulders (Legs first, then Shoulders)
    (2, 1, "Leg Press", "Quads / Legs", 4, "8-12", 120.0),
    (2, 2, "Hamstring Curl", "Hamstrings", 3, "10-12", 40.0),
    (2, 3, "Hip Adductor (Inner Thigh)", "Adductors", 3, "12-15", 40.0),
    (2, 4, "Hip Abductor (Outer Hips)", "Abductors", 3, "12-15", 40.0),
    (2, 5, "Standing Calf Raises", "Calves", 4, "12-15", 50.0),
    (2, 6, "Shoulder Press", "Front Delts", 5, "10-12", 20.0),
    (2, 7, "Lateral Raises", "Lateral Delts", 5, "10-12", 20.0),
    (2, 8, "Reverse Pec-Dec Fly", "Rear Delts", 5, "10-15", 20.0),
    (2, 9, "Shrugs", "Shrug Muscle", 3, "15-30", 20.0),
    # Thursday - Shoulders & Traps
    (3, 1, "Seated Overhead Dumbbell Press", "Front Delts", 4, "8-10", 26.0),
    (3, 2, "Cable Lateral Raises", "Side Delts", 4, "12-15", 10.0),
    (3, 3, "Reverse Pec Deck", "Rear Delts", 3, "12-15", 40.0),
    (3, 4, "Dumbbell Shrugs", "Traps", 3, "12-15", 32.0),
    # Friday - Back & Biceps
    (4, 1, "Lat Pulldown", "Lats", 4, "8-12", 45.0),
    (4, 2, "Seated Cable Row", "Mid Back", 4, "8-12", 45.0),
    (4, 3, "Barbell Bent-Over Row", "Mid Back", 4, "8-10", 60.0),
    (4, 4, "Iso-Lateral Row Machine", "Lats / Mid Back", 3, "10-12", 40.0),
    (4, 5, "Barbell / EZ-Bar Bicep Curl", "Biceps", 3, "8-12", 25.0),
    (4, 6, "Hammer Curls", "Brachialis", 3, "10-12", 14.0),
    (4, 7, "Preacher Curls", "Biceps", 3, "10-12", 22.5),
    # Saturday - Shoulders & Legs (Shoulders first, then Legs)
    (5, 1, "Shoulder Press", "Front Delts", 5, "10-12", 20.0),
    (5, 2, "Lateral Raises", "Lateral Delts", 5, "10-12", 20.0),
    (5, 3, "Reverse Pec-Dec Fly", "Rear Delts", 5, "10-15", 20.0),
    (5, 4, "Shrugs", "Shrug Muscle", 3, "15-30", 20.0),
    (5, 5, "Leg Extension (Quadriceps)", "Quadriceps", 4, "10-12", 50.0),
    (5, 6, "Hamstring Curl", "Hamstrings", 3, "10-12", 40.0),
    (5, 7, "Hip Thrust / Glute Bridge", "Glutes", 3, "10-12", 60.0),
    (5, 8, "Standing Calf Raises", "Calves", 4, "12-15", 50.0),
    # Sunday - Recovery
    (6, 1, "Mobility & Thoracic Stretch Flow", "Mobility", 2, "10 min", 0.0),
]

_DEFAULT_RULES: list[tuple[str, str, str, str, int, int]] = [
    (
        "gym_attended",
        "Gym Session Attended",
        "Checked in and completed your gym session",
        "protocol",
        25,
        1,
    ),
    (
        "warmup_done",
        "Warm-Up Protocol Done",
        "Completed mobility and warm-up sets before lifting",
        "protocol",
        15,
        1,
    ),
    (
        "exercises_done",
        "Workout Sets Completed",
        "Finished all planned daily exercises and sets",
        "protocol",
        30,
        1,
    ),
    (
        "nutrition_done",
        "Protein & Nutrient Targets Hit",
        "Met daily protein and hydration goals",
        "protocol",
        30,
        1,
    ),
    (
        "missed_item",
        "Missed Exercise / Warm-Up / Target",
        "Auto deduction per skipped exercise, missed warm-up, or missed goal",
        "penalty",
        -5,
        1,
    ),
    (
        "missed_gym",
        "Skipped Gym Session",
        "Marked scheduled workout day as missed",
        "penalty",
        -50,
        1,
    ),
    (
        "clean_day",
        "Clean Discipline Kept",
        "Maintained full self-control and focus all day",
        "habit",
        25,
        0,
    ),
    (
        "steps_8k",
        "8,000+ Daily Steps",
        "Hit daily NEAT walking movement goal",
        "habit",
        10,
        0,
    ),
    (
        "sleep_7h",
        "7.5h+ Quality Sleep",
        "Restorative sleep for muscle recovery",
        "habit",
        15,
        0,
    ),
    (
        "creatine_supps",
        "Creatine & Micronutrients",
        "Took daily creatine and essential vitamins",
        "habit",
        5,
        0,
    ),
    (
        "cold_shower",
        "Cold Shower Reset",
        "Completed morning mental resilience habit",
        "habit",
        10,
        0,
    ),
    (
        "junk_food",
        "Junk Food / Sugar Binge",
        "Off-plan high-sugar or fried binge meal",
        "penalty",
        -20,
        0,
    ),
    (
        "late_night_scroll",
        "Late-Night Doomscrolling",
        "Lost sleep scrolling past bedtime",
        "penalty",
        -10,
        0,
    ),
    (
        "relapse_fap",
        "Self-Control Relapse (F*p)",
        "Major discipline penalty (-1000 points)",
        "penalty",
        -1000,
        1,
    ),
]


def utc_now_iso() -> str:
    """Return current UTC ISO-8601 timestamp."""
    return datetime.now(UTC).isoformat()


def connect(db_path: Path) -> sqlite3.Connection:
    """Open a configured SQLite connection with WAL mode and foreign keys enabled."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path, timeout=5.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


@contextmanager
def db_session(db_path: Path):
    """Context manager handling transaction commit/rollback and closing."""
    conn = connect(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path) -> None:
    """Create schema tables and seed default split, targets, and scoring rules once."""
    with db_session(db_path) as conn:
        conn.executescript(_SCHEMA_SQL)

        # Lightweight migration for existing databases created before drop-set support
        set_cols = {
            row["name"] for row in conn.execute("PRAGMA table_info(daily_exercise_sets)").fetchall()
        }
        if "is_drop_set" not in set_cols:
            conn.execute(
                "ALTER TABLE daily_exercise_sets ADD COLUMN is_drop_set INTEGER NOT NULL DEFAULT 0"
            )

        split_count = conn.execute("SELECT COUNT(*) FROM weekly_splits").fetchone()[0]
        if split_count == 0:
            conn.executemany(
                """
                INSERT INTO weekly_splits (
                    weekday, day_name, muscle_group, is_rest_day, warmup_plan, notes
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                _DEFAULT_SPLITS,
            )
            conn.executemany(
                """
                INSERT INTO split_exercises (
                    weekday, position, name, muscle_tag, target_sets, target_reps, target_weight_kg
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                _DEFAULT_EXERCISES,
            )

        target_exists = conn.execute("SELECT 1 FROM nutrition_targets WHERE id = 1").fetchone()
        if target_exists is None:
            conn.execute("INSERT INTO nutrition_targets (id) VALUES (1)")

        for slug, title, description, category, points, is_system in _DEFAULT_RULES:
            conn.execute(
                """
                INSERT OR IGNORE INTO point_rules (
                    slug, title, description, category, points, is_system, active
                ) VALUES (?, ?, ?, ?, ?, ?, 1)
                """,
                (slug, title, description, category, points, is_system),
            )


def ensure_daily_log(conn: sqlite3.Connection, log_date: str) -> sqlite3.Row:
    """Return the daily_logs row for log_date, creating it from weekly split if missing."""
    existing = conn.execute(
        "SELECT * FROM daily_logs WHERE log_date = ?",
        (log_date,),
    ).fetchone()
    if existing is not None:
        return existing

    parsed_date = date.fromisoformat(log_date)
    weekday = parsed_date.weekday()
    split = conn.execute(
        "SELECT * FROM weekly_splits WHERE weekday = ?",
        (weekday,),
    ).fetchone()

    muscle_group = split["muscle_group"] if split else "Full Body"
    is_rest = bool(split["is_rest_day"]) if split else False
    warmup_plan = split["warmup_plan"] if split else ""
    gym_status = "rest" if is_rest else "planned"

    conn.execute(
        """
        INSERT INTO daily_logs (
            log_date, muscle_group, gym_status, warmup_done, warmup_notes, workout_notes, updated_at
        ) VALUES (?, ?, ?, 0, ?, '', ?)
        """,
        (log_date, muscle_group, gym_status, warmup_plan, utc_now_iso()),
    )

    templates = conn.execute(
        """
        SELECT position, name, muscle_tag, target_sets, target_reps, target_weight_kg
        FROM split_exercises
        WHERE weekday = ?
        ORDER BY position ASC, id ASC
        """,
        (weekday,),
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

    created = conn.execute(
        "SELECT * FROM daily_logs WHERE log_date = ?",
        (log_date,),
    ).fetchone()
    assert created is not None
    return created


async def run_db[T](db_path: Path, fn: Callable[[sqlite3.Connection], T]) -> T:
    """Execute a synchronous SQLite transaction in a worker thread without blocking winloop."""

    def _runner() -> T:
        with db_session(db_path) as conn:
            return fn(conn)

    return await anyio.to_thread.run_sync(_runner)
