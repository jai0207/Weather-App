from typing import Any

import pytest
from pydantic import ValidationError

from weather_app.config import Settings


def make(**kwargs: Any) -> Settings:
    return Settings(_env_file=None, **kwargs)


@pytest.fixture(autouse=True)
def clean_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in (
        "WEATHER_CORS_ORIGINS",
        "WEATHER_WEATHER_PROVIDER",
        "WEATHER_CACHE_TTL_SECONDS",
    ):
        monkeypatch.delenv(name, raising=False)


def test_defaults() -> None:
    settings = make()

    assert settings.weather_provider == "open_meteo"
    assert settings.cache_ttl_seconds == 600.0
    assert settings.cors_origins == [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]


def test_cors_origins_from_comma_separated_env(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(
        "WEATHER_CORS_ORIGINS", "http://localhost:4000, http://127.0.0.1:4000/"
    )

    assert make().cors_origins == ["http://localhost:4000", "http://127.0.0.1:4000"]


def test_cors_origins_from_json_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("WEATHER_CORS_ORIGINS", '["app://sorami"]')

    assert make().cors_origins == ["app://sorami"]


def test_wildcard_cors_origin_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("WEATHER_CORS_ORIGINS", "http://localhost:5173,*")

    with pytest.raises(ValidationError):
        make()


def test_provider_can_be_switched_by_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("WEATHER_WEATHER_PROVIDER", "mock")

    assert make().weather_provider == "mock"


def test_unknown_provider_is_rejected() -> None:
    with pytest.raises(ValidationError):
        make(weather_provider="nope")