"""Application settings, read from WEATHER_* environment variables or a .env file."""

import json
from functools import lru_cache
from typing import Annotated, Any, Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="WEATHER_",
        env_file=".env",
        extra="ignore",
    )

    # Where weather comes from. "mock" gives deterministic offline data.
    weather_provider: Literal["open_meteo", "mock"] = "open_meteo"

    # Time zone the mock provider reports for every location (mock only).
    mock_timezone: str = "Asia/Kolkata"

    # In-memory forecast cache. Entries older than the TTL are refetched, but are
    # still served (flagged meta.isStale) if the provider fails, up to
    # stale_max_age_seconds after they were fetched.
    cache_ttl_seconds: float = 600.0
    cache_max_entries: int = 512
    stale_max_age_seconds: float = 21600.0

    # Maximum simultaneous requests to the weather provider.
    upstream_concurrency: int = Field(default=5, ge=1, le=20)

    # Open-Meteo forecast endpoint (keyless; free tier is non-commercial only).
    open_meteo_url: str = "https://api.open-meteo.com/v1/forecast"

    # Upstream HTTP timeouts, in seconds.
    http_timeout_seconds: float = 10.0
    http_connect_timeout_seconds: float = 5.0

    # Browser origins allowed by CORS (the electron-vite dev server by default).
    # Set WEATHER_CORS_ORIGINS to a comma-separated list or a JSON list, e.g.
    #   WEATHER_CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
    # "*" is rejected on purpose: list explicit origins only.
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: list(DEFAULT_CORS_ORIGINS)
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value: Any) -> Any:
        if isinstance(value, str):
            text = value.strip()
            value = json.loads(text) if text.startswith("[") else text.split(",")
        if not isinstance(value, list | tuple):
            return value
        origins = [str(item).strip().rstrip("/") for item in value]
        origins = [origin for origin in origins if origin]
        if "*" in origins:
            raise ValueError("Wildcard CORS origins are not allowed; list each origin.")
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()