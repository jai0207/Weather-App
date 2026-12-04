"""Application settings, read from WEATHER_* environment variables or a .env file."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="WEATHER_",
        env_file=".env",
        extra="ignore",
    )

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