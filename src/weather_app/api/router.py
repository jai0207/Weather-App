from fastapi import APIRouter

from weather_app.api import health, weather

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(weather.router)