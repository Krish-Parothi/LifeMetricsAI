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
