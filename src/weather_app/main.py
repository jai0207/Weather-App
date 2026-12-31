"""FastAPI application factory. Importing this module performs no I/O."""

import datetime as dt
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from weather_app.api.router import api_router
from weather_app.config import Settings, get_settings
from weather_app.errors import register_error_handlers
from weather_app.providers import build_provider
from weather_app.providers.base import WeatherProvider
from weather_app.services.cache import TTLCache
from weather_app.services.weather import WeatherService


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Create the shared HTTP client and the weather service; close on exit."""
    settings: Settings = app.state.settings
    clock: Callable[[], dt.datetime] | None = app.state.clock
    timeout = httpx.Timeout(
        settings.http_timeout_seconds,
        connect=settings.http_connect_timeout_seconds,
    )
    async with httpx.AsyncClient(
        timeout=timeout,
        headers={"User-Agent": "Sorami/0.1"},
    ) as client:
        provider = app.state.provider_override or build_provider(
            settings, client, clock
        )
        app.state.weather_service = WeatherService(
            provider=provider,
            cache=TTLCache(
                ttl_seconds=settings.cache_ttl_seconds,
                max_entries=settings.cache_max_entries,
            ),
            clock=clock,
            max_concurrency=settings.upstream_concurrency,
            stale_max_age=settings.stale_max_age_seconds,
        )
        yield


def create_app(
    settings: Settings | None = None,
    provider: WeatherProvider | None = None,
    clock: Callable[[], dt.datetime] | None = None,
) -> FastAPI:
    """Build the app. `provider` and `clock` are overrides used by tests."""
    app = FastAPI(title="Sorami API", lifespan=lifespan)
    app.state.settings = settings or get_settings()
    app.state.provider_override = provider
    app.state.clock = clock

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app.state.settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Accept", "Content-Type"],
    )

    register_error_handlers(app)
    app.include_router(api_router)
    return app