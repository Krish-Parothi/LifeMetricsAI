from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

_SERVER_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Typed runtime settings loaded once from environment / .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="LIFEMETRICS_",
        extra="ignore",
    )

    app_name: str = "LifeMetricsAI API"
    app_version: str = "0.1.0"
    environment: Literal["development", "production", "test"] = "development"
    host: str = "127.0.0.1"
    port: int = 8000
    workers: int = 1
    docs_enabled: bool = True
    log_access: bool = False
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    db_path: Path = _SERVER_ROOT / "data" / "lifemetrics.db"


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance to avoid repeated env parsing."""
    return Settings()
