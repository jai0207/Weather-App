from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request

from weather_app.schemas import (
    CitySummary,
    SummaryRequest,
    UnitSystem,
    WeatherResponse,
)
from weather_app.services.weather import DEFAULT_FORECAST_DAYS, WeatherService

router = APIRouter(tags=["weather"])


def get_weather_service(request: Request) -> WeatherService:
    return request.app.state.weather_service


ServiceDep = Annotated[WeatherService, Depends(get_weather_service)]


@router.get("/weather", response_model=WeatherResponse)
async def get_weather(
    service: ServiceDep,
    lat: Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)],
    lon: Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)],
    units: UnitSystem = "metric",
    days: Annotated[int, Query(ge=1, le=16)] = DEFAULT_FORECAST_DAYS,
    name: Annotated[str | None, Query(max_length=100)] = None,
    region: Annotated[str | None, Query(max_length=100)] = None,
    country: Annotated[str | None, Query(max_length=100)] = None,
) -> WeatherResponse:
    return await service.get_weather(
        lat=lat,
        lon=lon,
        units=units,
        days=days,
        name=name,
        region=region,
        country=country,
    )


@router.post("/weather/summary", response_model=list[CitySummary])
async def get_weather_summary(
    body: SummaryRequest,
    service: ServiceDep,
    units: UnitSystem = "metric",
) -> list[CitySummary]:
    return await service.get_summaries(body.cities, units)