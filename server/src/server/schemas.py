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
