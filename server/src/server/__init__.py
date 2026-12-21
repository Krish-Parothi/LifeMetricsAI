from pathlib import Path

from granian import Granian
from granian.constants import HTTPModes, Interfaces, Loops

from server.app import app, create_app
from server.config import get_settings

__all__ = ["app", "create_app", "dev", "main"]


def _run_server(*, reload: bool) -> None:
    settings = get_settings()
    src_dir = Path(__file__).resolve().parent
    Granian(
        "server.app:app",
        address=settings.host,
        port=settings.port,
        interface=Interfaces.ASGI,
        workers=1 if reload else settings.workers,
        loop=Loops.auto,
        http=HTTPModes.auto,
        log_access=reload or settings.log_access,
        reload=reload,
        reload_paths=[src_dir] if reload else None,
    ).run()


def main() -> None:
    """Start the Granian ASGI server."""
    _run_server(reload=False)


def dev() -> None:
    """Start the Granian ASGI server with file-watch reload."""
    _run_server(reload=True)
