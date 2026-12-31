"""Turns provider forecasts into the frontend contract; owns caching."""

import asyncio
import datetime as dt
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from zoneinfo import ZoneInfo

from weather_app.errors import UpstreamError
from weather_app.providers.base import Forecast, WeatherProvider
from weather_app.schemas import (
    CityRef,
    CitySummary,
    CurrentWeather,
    DailyForecast,
    HourlyForecast,
    Location,
    UnitSystem,
    WeatherMeta,
    WeatherResponse,
)
from weather_app.services import units as u
from weather_app.services.cache import TTLCache
from weather_app.services.conditions import condition_from_wmo
from weather_app.services.descriptions import describe_current, describe_day

DEFAULT_FORECAST_DAYS = 7
HOURLY_COUNT = 48
_COORDINATE_DECIMALS = 2  # ~1.1 km; nearby requests share a cache entry

CacheKey = tuple[float, float, UnitSystem, int]


@dataclass(frozen=True, slots=True)
class CachedForecast:
    forecast: Forecast
    fetched_at: dt.datetime


@dataclass(frozen=True, slots=True)
class _Loaded:
    forecast: Forecast
    fetched_at: dt.datetime
    is_stale: bool


def _utc_now() -> dt.datetime:
    return dt.datetime.now(dt.UTC)


def _iso(value: dt.datetime) -> str:
    return value.replace(microsecond=0).isoformat()


class WeatherService:
    def __init__(
        self,
        provider: WeatherProvider,
        cache: TTLCache[CacheKey, CachedForecast],
        clock: Callable[[], dt.datetime] | None = None,
        *,
        max_concurrency: int = 5,
        stale_max_age: float | None = None,
    ) -> None:
        self._provider = provider
        self._cache = cache
        self._clock = clock or _utc_now
        # Caps simultaneous provider calls, e.g. when a summary covers many cities.
        self._semaphore = asyncio.Semaphore(max_concurrency)
        # Expired entries older than this are never served stale (None = no limit).
        self._stale_max_age = stale_max_age

    async def get_weather(
        self,
        *,
        lat: float,
        lon: float,
        units: UnitSystem,
        days: int = DEFAULT_FORECAST_DAYS,
        name: str | None = None,
        region: str | None = None,
        country: str | None = None,
    ) -> WeatherResponse:
        lat, lon = _normalize(lat), _normalize(lon)
        loaded = await self._load(lat, lon, units, days)
        forecast = loaded.forecast
        labels = u.unit_labels(units)

        current = forecast.current
        cond = condition_from_wmo(current.weather_code, current.is_day)
        temp = u.temperature(current.temperature, units)
        feels = u.temperature(current.feels_like, units)
        wind = u.speed(current.wind_speed, units)
        headline, summary = describe_current(
            cond, temp, feels, current.humidity, wind, labels
        )

        daily: list[DailyForecast] = []
        for day in forecast.daily[:days]:
            day_cond = condition_from_wmo(day.weather_code, True)
            t_max = u.temperature(day.temp_max, units)
            t_min = u.temperature(day.temp_min, units)
            day_wind = u.speed(day.wind_speed, units)
            day_headline, day_summary = describe_day(
                day_cond, t_max, t_min, day.precip_probability, day_wind, labels
            )
            daily.append(
                DailyForecast(
                    date=day.date.isoformat(),
                    temp_max=t_max,
                    temp_min=t_min,
                    precip_probability=day.precip_probability,
                    wind_speed=day_wind,
                    sunrise=_iso(day.sunrise),
                    sunset=_iso(day.sunset),
                    condition=day_cond,
                    headline=day_headline,
                    summary=day_summary,
                )
            )

        tz = ZoneInfo(forecast.timezone)
        return WeatherResponse(
            location=Location(
                name=name or f"{lat:.2f}, {lon:.2f}",
                region=region or "",
                country=country or "",
                lat=lat,
                lon=lon,
                timezone=forecast.timezone,
            ),
            units=labels,
            current=CurrentWeather(
                time=_iso(current.time),
                temperature=temp,
                feels_like=feels,
                humidity=current.humidity,
                wind_speed=wind,
                wind_direction=current.wind_direction,
                pressure=u.pressure(current.pressure, units),
                uv_index=current.uv_index,
                visibility=u.visibility(current.visibility, units),
                condition=cond,
                headline=headline,
                summary=summary,
            ),
            hourly=[
                HourlyForecast(
                    time=_iso(h.time),
                    temperature=u.temperature(h.temperature, units),
                    precip_probability=h.precip_probability,
                    precip_amount=u.precipitation(h.precip_amount, units),
                    wind_speed=u.speed(h.wind_speed, units),
                    condition=condition_from_wmo(h.weather_code, h.is_day),
                )
                for h in forecast.hourly[:HOURLY_COUNT]
            ],
            daily=daily,
            alerts=[],
            meta=WeatherMeta(
                fetched_at=_iso(loaded.fetched_at.astimezone(tz)),
                is_stale=loaded.is_stale,
                provider=self._provider.name,
            ),
        )

    async def get_summaries(
        self, cities: Sequence[CityRef], units: UnitSystem
    ) -> list[CitySummary]:
        """One summary per city, in request order.

        A city whose forecast fails is left out; if every city fails, the
        upstream error is raised.
        """
        results = await asyncio.gather(
            *(
                self._load(
                    _normalize(c.lat), _normalize(c.lon), units, DEFAULT_FORECAST_DAYS
                )
                for c in cities
            ),
            return_exceptions=True,
        )

        summaries: list[CitySummary] = []
        first_error: UpstreamError | None = None
        for city, result in zip(cities, results, strict=True):
            if isinstance(result, UpstreamError):
                first_error = first_error or result
                continue
            if isinstance(result, BaseException):
                raise result
            forecast = result.forecast
            today = forecast.daily[0]
            current = forecast.current
            summaries.append(
                CitySummary(
                    id=city.id,
                    name=city.name,
                    temperature=u.temperature(current.temperature, units),
                    temp_max=u.temperature(today.temp_max, units),
                    temp_min=u.temperature(today.temp_min, units),
                    condition=condition_from_wmo(current.weather_code, current.is_day),
                )
            )
        if not summaries and first_error is not None:
            raise first_error
        return summaries

    async def _load(
        self, lat: float, lon: float, units: UnitSystem, days: int
    ) -> _Loaded:
        key: CacheKey = (lat, lon, units, days)
        fresh = self._cache.get(key)
        if fresh is not None:
            return _Loaded(fresh.forecast, fresh.fetched_at, False)
        try:
            async with self._semaphore:
                forecast = await self._provider.fetch_forecast(lat, lon, days)
        except UpstreamError:
            stale = self._cache.get_stale(key, max_age=self._stale_max_age)
            if stale is not None:
                return _Loaded(stale.forecast, stale.fetched_at, True)
            raise
        fetched_at = self._clock()
        self._cache.set(key, CachedForecast(forecast, fetched_at))
        return _Loaded(forecast, fetched_at, False)


def _normalize(coordinate: float) -> float:
    return round(coordinate, _COORDINATE_DECIMALS)