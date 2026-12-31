"""Weather data providers."""

import datetime as dt
from collections.abc import Callable

import httpx

from weather_app.config import Settings
from weather_app.providers.base import WeatherProvider
from weather_app.providers.mock import MockWeatherProvider
from weather_app.providers.open_meteo import OpenMeteoProvider


def build_provider(
    settings: Settings,
    client: httpx.AsyncClient,
    clock: Callable[[], dt.datetime] | None = None,
) -> WeatherProvider:
    """Create the provider selected by WEATHER_WEATHER_PROVIDER."""
    if settings.weather_provider == "mock":
        return MockWeatherProvider(timezone=settings.mock_timezone, clock=clock)
    return OpenMeteoProvider(client, base_url=settings.open_meteo_url)