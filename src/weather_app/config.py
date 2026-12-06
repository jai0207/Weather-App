"""Application settings, read from WEATHER_* environment variables or a .env file."""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="WEATHER_",
        env_file=".env",
        extra="ignore",
    )

    # Which weather source to use. Only "mock" exists in this milestone step;
    # "open_meteo" arrives next without any change to the API contract.
    weather_provider: Literal["mock"] = "mock"

    # Time zone the mock provider reports for every location (mock only).
    mock_timezone: str = "Asia/Kolkata"

    # In-memory forecast cache.
    cache_ttl_seconds: float = 600.0
    cache_max_entries: int = 512

    # Open-Meteo forecast endpoint (keyless; free tier is non-commercial only).
    open_meteo_url: str = "https://api.open-meteo.com/v1/forecast"

    # Upstream HTTP timeouts, in seconds.
    http_timeout_seconds: float = 10.0
    http_connect_timeout_seconds: float = 5.0

    # Browser origins allowed by CORS. Default is the electron-vite dev server.
    # Override with a JSON list, e.g. WEATHER_CORS_ORIGINS='["http://localhost:5173"]'
    cors_origins: list[str] = ["http://localhost:5173"]


@lru_cache
def get_settings() -> Settings:
    return Settings()