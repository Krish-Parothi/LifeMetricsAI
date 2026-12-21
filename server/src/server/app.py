import asyncio
import platform
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from server.config import Settings, get_settings
from server.db import init_db
from server.routers.dashboard import router as dashboard_router
from server.routers.habits import router as habits_router
from server.routers.nutrition import router as nutrition_router
from server.routers.splits import router as splits_router
from server.routers.workouts import router as workouts_router
from server.schemas import (
    HealthResponse,
    PingRequest,
    PingResponse,
    RuntimeInfoResponse,
)


class ServerTimingMiddleware:
    """Minimal pure-ASGI timing middleware (avoids BaseHTTPMiddleware stream overhead)."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        start_ns = time.perf_counter_ns()

        async def send_with_timing(message: Message) -> None:
            if message["type"] == "http.response.start":
                elapsed_ms = (time.perf_counter_ns() - start_ns) / 1_000_000
                headers = MutableHeaders(scope=message)
                headers.append("Server-Timing", f"app;dur={elapsed_ms:.3f}")
            await send(message)

        await self.app(scope, receive, send_with_timing)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Manage startup and graceful shutdown resources."""
    yield


def _active_loop_name() -> str:
    try:
        loop = asyncio.get_running_loop()
        return f"{type(loop).__module__}.{type(loop).__name__}"
    except RuntimeError:
        return "unknown"


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application."""
    cfg = settings or get_settings()
    init_db(cfg.db_path)

    app = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        docs_url="/docs" if cfg.docs_enabled else None,
        redoc_url="/redoc" if cfg.docs_enabled else None,
        openapi_url="/openapi.json" if cfg.docs_enabled else None,
        lifespan=lifespan,
    )
    app.state.settings = cfg

    app.add_middleware(ServerTimingMiddleware)
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["system"])
    async def health() -> HealthResponse:
        return HealthResponse(
            service=cfg.app_name,
            version=cfg.app_version,
            timestamp_ms=time.time_ns() // 1_000_000,
        )

    api_v1 = APIRouter(prefix="/api/v1", tags=["v1"])

    @api_v1.get("/info")
    async def runtime_info() -> RuntimeInfoResponse:
        return RuntimeInfoResponse(
            service=cfg.app_name,
            version=cfg.app_version,
            environment=cfg.environment,
            python_version=platform.python_version(),
            asgi_server="granian",
            event_loop=_active_loop_name(),
            json_engine="pydantic-core (rust)",
        )

    @api_v1.post("/ping")
    async def ping(body: PingRequest) -> PingResponse:
        start_ns = time.perf_counter_ns()
        received_ms = time.time_ns() // 1_000_000
        elapsed_us = (time.perf_counter_ns() - start_ns) // 1_000
        return PingResponse(
            server_received_at_ms=received_ms,
            client_sent_at_ms=body.client_sent_at_ms,
            server_processing_us=elapsed_us,
            echo=body.payload,
        )

    app.include_router(api_v1)
    app.include_router(splits_router)
    app.include_router(workouts_router)
    app.include_router(nutrition_router)
    app.include_router(habits_router)
    app.include_router(dashboard_router)
    return app


app = create_app()
