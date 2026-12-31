import datetime as dt
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from weather_app.config import Settings
from weather_app.main import create_app

# 08:30 UTC is 14:00 in Asia/Kolkata (the mock provider's time zone).
FIXED_NOW = dt.datetime(2026, 12, 5, 8, 30, tzinfo=dt.UTC)


def fixed_clock() -> dt.datetime:
    return FIXED_NOW


@pytest.fixture
def settings() -> Settings:
    """Offline settings: deterministic mock provider, no .env file."""
    return Settings(_env_file=None, weather_provider="mock")


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    # The context manager runs the app lifespan (builds the weather service).
    with TestClient(create_app(settings, clock=fixed_clock)) as test_client:
        yield test_client