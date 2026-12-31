import pytest
from fastapi.testclient import TestClient

from weather_app.config import Settings
from weather_app.main import create_app

DEV_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]


@pytest.mark.parametrize("origin", DEV_ORIGINS)
def test_cors_allows_both_dev_origins(client: TestClient, origin: str) -> None:
    response = client.get("/health", headers={"Origin": origin})

    assert response.headers["access-control-allow-origin"] == origin


@pytest.mark.parametrize("origin", DEV_ORIGINS)
def test_cors_preflight_for_summary_post(client: TestClient, origin: str) -> None:
    response = client.options(
        "/weather/summary",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    assert "POST" in response.headers["access-control-allow-methods"]


def test_cors_rejects_unlisted_origins(client: TestClient) -> None:
    response = client.get("/health", headers={"Origin": "http://evil.example"})

    assert "access-control-allow-origin" not in response.headers


def test_cors_origins_are_configurable() -> None:
    settings = Settings(
        _env_file=None,
        weather_provider="mock",
        cors_origins=["app://sorami"],
    )
    with TestClient(create_app(settings)) as client:
        allowed = client.get("/health", headers={"Origin": "app://sorami"})
        denied = client.get("/health", headers={"Origin": DEV_ORIGINS[0]})

    assert allowed.headers["access-control-allow-origin"] == "app://sorami"
    assert "access-control-allow-origin" not in denied.headers