from pathlib import Path

from fastapi.testclient import TestClient

from server.app import create_app
from server.config import Settings


def _client(tmp_path: Path) -> TestClient:
    app = create_app(Settings(environment="test", docs_enabled=True, db_path=tmp_path / "test.db"))
    return TestClient(app)


def test_health_returns_ok_and_server_timing(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert "server-timing" in response.headers
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "LifeMetricsAI API"
    assert isinstance(payload["timestamp_ms"], int)


def test_runtime_info_reports_granian_and_pydantic_core(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        response = client.get("/api/v1/info")

    assert response.status_code == 200
    payload = response.json()
    assert payload["asgi_server"] == "granian"
    assert payload["json_engine"] == "pydantic-core (rust)"
    assert payload["environment"] == "test"


def test_ping_echoes_payload_and_timestamps(tmp_path: Path) -> None:
    with _client(tmp_path) as client:
        response = client.post(
            "/api/v1/ping",
            json={"client_sent_at_ms": 1700000000000, "payload": "speed-check"},
        )

    assert response.status_code == 200
    payload = response.json()
    assert payload["ok"] is True
    assert payload["client_sent_at_ms"] == 1700000000000
    assert payload["echo"] == "speed-check"
    assert payload["server_processing_us"] >= 0
