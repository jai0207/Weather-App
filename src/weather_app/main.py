"""FastAPI application factory. Importing this module performs no I/O."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from weather_app.api.router import api_router
from weather_app.config import Settings, get_settings


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Create one shared HTTP client for the app's lifetime and close it on exit."""
    settings: Settings = app.state.settings
    timeout = httpx.Timeout(
        settings.http_timeout_seconds,
        connect=settings.http_connect_timeout_seconds,
    )
    async with httpx.AsyncClient(
        timeout=timeout,
        headers={"User-Agent": "WeatherWise/0.1"},
    ) as client:
        app.state.http_client = client
        yield


def create_app(settings: Settings | None = None) -> FastAPI:
    app = FastAPI(title="WeatherWise API", lifespan=lifespan)
    app.state.settings = settings or get_settings()

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app.state.settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET"],
        allow_headers=["Accept", "Content-Type"],
    )

    app.include_router(api_router)
    return app