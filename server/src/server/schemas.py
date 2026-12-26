from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class HealthResponse(BaseModel):
    """Lightweight liveness check payload."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["ok"] = "ok"
    service: str
    version: str
    timestamp_ms: int


class RuntimeInfoResponse(BaseModel):
    """Backend runtime and performance stack summary."""

    model_config = ConfigDict(extra="forbid")

    service: str
    version: str
    environment: str
    python_version: str
    asgi_server: str
    event_loop: str
    json_engine: str


class PingRequest(BaseModel):
    """Round-trip benchmark payload from client."""

    model_config = ConfigDict(extra="forbid")

    client_sent_at_ms: int | None = None
    payload: str | None = Field(default=None, max_length=256)


class PingResponse(BaseModel):
    """Round-trip benchmark response including server execution time."""

    model_config = ConfigDict(extra="forbid")

    ok: bool = True
    server_received_at_ms: int
    client_sent_at_ms: int | None = None
    server_processing_us: int
    echo: str | None = None


class SplitExerciseOut(BaseModel):
    """Ordered exercise template inside a weekly split day."""

    model_config = ConfigDict(extra="forbid")

    id: int
    weekday: int
    position: int
    name: str
    muscle_tag: str
    target_sets: int
    target_reps: str
    target_weight_kg: float


class SplitExerciseCreate(BaseModel):
    """Create a new template exercise on a weekly split day."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    muscle_tag: str = Field(default="", max_length=60)
    target_sets: int = Field(default=3, ge=1, le=20)
    target_reps: str = Field(default="8-12", min_length=1, max_length=32)
    target_weight_kg: float = Field(default=0.0, ge=0.0, le=1000.0)


class SplitExerciseUpdate(BaseModel):
    """Update a template exercise on a weekly split day."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    muscle_tag: str | None = Field(default=None, max_length=60)
    target_sets: int | None = Field(default=None, ge=1, le=20)
    target_reps: str | None = Field(default=None, min_length=1, max_length=32)
    target_weight_kg: float | None = Field(default=None, ge=0.0, le=1000.0)


class ReorderRequest(BaseModel):
    """Ordered list of IDs specifying exercise execution priority."""

    model_config = ConfigDict(extra="forbid")

    exercise_ids: list[int] = Field(min_length=1)


class WeeklySplitOut(BaseModel):
    """One weekday (0=Monday .. 6=Sunday) of the user's training split."""

    model_config = ConfigDict(extra="forbid")

    weekday: int
    day_name: str
    muscle_group: str
    is_rest_day: bool
    warmup_plan: str
    notes: str
    exercises: list[SplitExerciseOut]


class WeeklySplitUpdate(BaseModel):
    """Update muscle focus, rest flag, warm-up plan, or notes for a weekday."""

    model_config = ConfigDict(extra="forbid")

    muscle_group: str | None = Field(default=None, min_length=1, max_length=100)
    is_rest_day: bool | None = None
    warmup_plan: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=500)


GymStatus = Literal["planned", "attended", "rest", "missed"]
ExerciseStatus = Literal["pending", "completed", "skipped"]


class DropSetEntryOut(BaseModel):
    """One reduced-weight sub-entry inside a drop set."""

    model_config = ConfigDict(extra="forbid")

    id: int
    drop_order: int
    actual_reps: int
    actual_weight_kg: float


class DropSetEntryIn(BaseModel):
    """Create or replace a reduced-weight drop entry inside a drop set."""

    model_config = ConfigDict(extra="forbid")

    actual_reps: int = Field(ge=0, le=500)
    actual_weight_kg: float = Field(default=0.0, ge=0.0, le=1000.0)


class ExerciseSetLogOut(BaseModel):
    """Actual reps and weight logged for one specific set."""

    model_config = ConfigDict(extra="forbid")

    id: int
    set_number: int
    actual_reps: int
    actual_weight_kg: float
    completed: bool
    is_drop_set: bool = False
    drops: list[DropSetEntryOut] = Field(default_factory=list)


class ExerciseSetLogUpsert(BaseModel):
    """Save actual reps, weight, and optional drop-set weight reductions for a set."""

    model_config = ConfigDict(extra="forbid")

    actual_reps: int = Field(ge=0, le=500)
    actual_weight_kg: float = Field(default=0.0, ge=0.0, le=1000.0)
    completed: bool = True
    is_drop_set: bool = False
    drops: list[DropSetEntryIn] | None = Field(default=None, max_length=20)


class WorkoutHistoryItemOut(BaseModel):
    """Compact summary of a logged workout day for daily tracking history."""

    model_config = ConfigDict(extra="forbid")

    log_date: str
    day_name: str
    muscle_group: str
    gym_status: GymStatus
    warmup_done: bool
    completed_exercises: int
    total_exercises: int
    completed_sets_total: int
    target_sets_total: int
    volume_kg: float


class DailyExerciseOut(BaseModel):
    """One exercise inside a daily workout log."""

    model_config = ConfigDict(extra="forbid")

    id: int
    log_date: str
    position: int
    name: str
    muscle_tag: str
    target_sets: int
    completed_sets: int
    target_reps: str
    weight_kg: float
    status: ExerciseStatus
    notes: str
    set_logs: list[ExerciseSetLogOut] = Field(default_factory=list)


class DailyExerciseCreate(BaseModel):
    """Add an exercise to a specific day's workout."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    muscle_tag: str = Field(default="", max_length=60)
    target_sets: int = Field(default=3, ge=1, le=20)
    target_reps: str = Field(default="8-12", min_length=1, max_length=32)
    weight_kg: float = Field(default=0.0, ge=0.0, le=1000.0)
    notes: str = Field(default="", max_length=300)


class DailyExerciseUpdate(BaseModel):
    """Update set completion, load, reps, status, or notes for a daily exercise."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    muscle_tag: str | None = Field(default=None, max_length=60)
    target_sets: int | None = Field(default=None, ge=1, le=20)
    completed_sets: int | None = Field(default=None, ge=0, le=20)
    target_reps: str | None = Field(default=None, min_length=1, max_length=32)
    weight_kg: float | None = Field(default=None, ge=0.0, le=1000.0)
    status: ExerciseStatus | None = None
    notes: str | None = Field(default=None, max_length=300)


class DailyWorkoutOut(BaseModel):
    """Complete workout log for a date including warm-up and exercise order."""

    model_config = ConfigDict(extra="forbid")

    log_date: str
    weekday: int
    day_name: str
    muscle_group: str
    gym_status: GymStatus
    warmup_done: bool
    warmup_notes: str
    workout_notes: str
    exercises: list[DailyExerciseOut]
    completed_sets_total: int
    target_sets_total: int
    completed_exercises: int
    skipped_exercises: int


class DailyWorkoutUpdate(BaseModel):
    """Update day muscle focus, gym status, warm-up toggle, or apply a split preset."""

    model_config = ConfigDict(extra="forbid")

    muscle_group: str | None = Field(default=None, min_length=1, max_length=100)
    gym_status: GymStatus | None = None
    warmup_done: bool | None = None
    warmup_notes: str | None = Field(default=None, max_length=500)
    workout_notes: str | None = Field(default=None, max_length=1000)
    apply_split_weekday: int | None = Field(default=None, ge=0, le=6)


MealType = Literal["breakfast", "lunch", "dinner", "snack", "shake", "supplement"]


class NutritionTargetsOut(BaseModel):
    """Daily protein, calorie, macro, fiber, and hydration targets."""

    model_config = ConfigDict(extra="forbid")

    calories_kcal: int
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    water_ml: int


class NutritionTargetsUpdate(BaseModel):
    """Update daily nutrition and hydration targets."""

    model_config = ConfigDict(extra="forbid")

    calories_kcal: int | None = Field(default=None, ge=500, le=10000)
    protein_g: float | None = Field(default=None, ge=20, le=500)
    carbs_g: float | None = Field(default=None, ge=0, le=1200)
    fat_g: float | None = Field(default=None, ge=0, le=400)
    fiber_g: float | None = Field(default=None, ge=0, le=150)
    water_ml: int | None = Field(default=None, ge=500, le=12000)


class MealEntryCreate(BaseModel):
    """Log a meal, protein shake, water intake, or supplement."""

    model_config = ConfigDict(extra="forbid")

    meal_type: MealType = "lunch"
    name: str = Field(min_length=1, max_length=120)
    calories_kcal: float = Field(default=0.0, ge=0.0, le=5000.0)
    protein_g: float = Field(default=0.0, ge=0.0, le=300.0)
    carbs_g: float = Field(default=0.0, ge=0.0, le=600.0)
    fat_g: float = Field(default=0.0, ge=0.0, le=300.0)
    fiber_g: float = Field(default=0.0, ge=0.0, le=100.0)
    water_ml: int = Field(default=0, ge=0, le=5000)
    micronutrients: str = Field(default="", max_length=200)


class MealEntryOut(BaseModel):
    """Persisted meal or nutrient entry."""

    model_config = ConfigDict(extra="forbid")

    id: int
    log_date: str
    meal_type: MealType
    name: str
    calories_kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    water_ml: int
    micronutrients: str
    created_at: str


class MacroTotals(BaseModel):
    """Aggregated daily nutrition totals."""

    model_config = ConfigDict(extra="forbid")

    calories_kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    water_ml: int


class DailyNutritionOut(BaseModel):
    """Complete daily diet summary, progress percentages, and meal entries."""

    model_config = ConfigDict(extra="forbid")

    log_date: str
    targets: NutritionTargetsOut
    totals: MacroTotals
    protein_pct: float
    calories_pct: float
    water_pct: float
    protein_goal_hit: bool
    hydration_goal_hit: bool
    entries: list[MealEntryOut]


RuleCategory = Literal["protocol", "habit", "penalty"]


class PointRuleOut(BaseModel):
    """Configurable reward or penalty rule."""

    model_config = ConfigDict(extra="forbid")

    id: int
    slug: str
    title: str
    description: str
    category: RuleCategory
    points: int
    is_system: bool
    active: bool


class PointRuleCreate(BaseModel):
    """Create a custom positive habit or negative penalty rule."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=250)
    category: Literal["habit", "penalty"] = "habit"
    points: int = Field(ge=-5000, le=5000)


class PointRuleUpdate(BaseModel):
    """Edit points, title, description, or active state of a rule."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=250)
    points: int | None = Field(default=None, ge=-5000, le=5000)
    active: bool | None = None


class HabitEventCreate(BaseModel):
    """Log a positive habit or negative discipline penalty on a date."""

    model_config = ConfigDict(extra="forbid")

    rule_id: int | None = None
    slug: str | None = Field(default=None, max_length=64)
    title: str | None = Field(default=None, min_length=1, max_length=100)
    points: int | None = Field(default=None, ge=-5000, le=5000)
    note: str = Field(default="", max_length=250)


class HabitEventOut(BaseModel):
    """Persisted habit or penalty event."""

    model_config = ConfigDict(extra="forbid")

    id: int
    log_date: str
    rule_id: int | None
    slug: str
    title: str
    points: int
    note: str
    created_at: str


class ScoreLineItem(BaseModel):
    """Single itemized reward or penalty line in the daily score breakdown."""

    model_config = ConfigDict(extra="forbid")

    key: str
    label: str
    category: Literal["protocol", "habit", "penalty"]
    points: int
    max_points: int | None = None
    status: Literal["earned", "partial", "pending", "penalty"]
    detail: str = ""
    event_id: int | None = None


class DailyScoreOut(BaseModel):
    """Complete daily score breakdown (0..100 protocol + penalties + habits)."""

    model_config = ConfigDict(extra="forbid")

    log_date: str
    protocol_points: int
    protocol_max_points: int
    auto_penalty_points: int
    habit_points: int
    net_points: int
    perfect_protocol: bool
    items: list[ScoreLineItem]
    events: list[HabitEventOut]


class DashboardSummaryOut(BaseModel):
    """Single-payload aggregate for fast client rendering of any calendar day."""

    model_config = ConfigDict(extra="forbid")

    log_date: str
    total_points: int
    gym_streak: int
    clean_streak: int
    workout: DailyWorkoutOut
    nutrition: DailyNutritionOut
    score: DailyScoreOut
    rules: list[PointRuleOut]
    splits: list[WeeklySplitOut]


class AnalyticsDayPoint(BaseModel):
    """One day's metrics inside the multi-day analytics trend."""

    model_config = ConfigDict(extra="forbid")

    log_date: str
    muscle_group: str
    gym_status: GymStatus
    warmup_done: bool
    completed_exercises: int
    total_exercises: int
    protein_g: float
    protein_target_g: float
    calories_kcal: float
    water_ml: int
    protocol_points: int
    net_points: int
    perfect_protocol: bool
    relapsed: bool


class AnalyticsOut(BaseModel):
    """Multi-day performance analytics and ledger summary."""

    model_config = ConfigDict(extra="forbid")

    end_date: str
    days: int
    total_points: int
    gym_streak: int
    clean_streak: int
    average_score: float
    gym_adherence_pct: float
    protein_hit_days: int
    perfect_days: int
    trend: list[AnalyticsDayPoint]
    recent_events: list[HabitEventOut]
