"""Open-Meteo forecast provider (keyless; the free tier is non-commercial only).

Everything is requested in metric units. Open-Meteo returns local timestamps
without an offset plus `utc_offset_seconds`, so each timestamp gets that fixed
offset attached. Any failure (timeout, 429, 5xx, bad or incomplete data) is
raised as UpstreamError so the service can fall back to stale cache; missing
core values are never invented.
"""

import asyncio
import datetime as dt
import logging
from typing import Any
from zoneinfo import ZoneInfo

import httpx

from weather_app.errors import UpstreamError
from weather_app.providers.base import (
    CurrentData,
    DailyData,
    Forecast,
    HourlyData,
)

logger = logging.getLogger(__name__)

HOURLY_COUNT = 48
MIN_FORECAST_DAYS = 3  # 48 hours from "now" can reach the third calendar day

_CURRENT = (
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "is_day",
    "weather_code",
    "pressure_msl",
    "wind_speed_10m",
    "wind_direction_10m",
)
_HOURLY = (
    "temperature_2m",
    "precipitation_probability",
    "precipitation",
    "wind_speed_10m",
    "weather_code",
    "is_day",
    "visibility",
    "uv_index",
)
_DAILY = (
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "precipitation_probability_max",
    "wind_speed_10m_max",
    "sunrise",
    "sunset",
    "uv_index_max",
)


class OpenMeteoProvider:
    name = "open-meteo"

    def __init__(
        self,
        client: httpx.AsyncClient,
        base_url: str = "https://api.open-meteo.com/v1/forecast",
        attempts: int = 2,
        retry_delay: float = 0.3,
    ) -> None:
        self._client = client
        self._url = base_url
        self._attempts = max(1, attempts)
        self._retry_delay = retry_delay

    async def fetch_forecast(self, lat: float, lon: float, days: int) -> Forecast:
        params: dict[str, str | float | int] = {
            "latitude": lat,
            "longitude": lon,
            "timezone": "auto",
            "forecast_days": max(days, MIN_FORECAST_DAYS),
            "current": ",".join(_CURRENT),
            "hourly": ",".join(_HOURLY),
            "daily": ",".join(_DAILY),
            "temperature_unit": "celsius",
            "wind_speed_unit": "kmh",
            "precipitation_unit": "mm",
        }
        return parse_forecast(await self._get_json(params), days)

    async def _get_json(self, params: dict[str, str | float | int]) -> dict[str, Any]:
        """GET with one retry for timeouts, connection errors and 5xx.

        Rate limiting (429) is not retried: retrying would only make it worse.
        """
        last_error = UpstreamError()
        for attempt in range(self._attempts):
            if attempt:
                await asyncio.sleep(self._retry_delay)
            try:
                response = await self._client.get(self._url, params=params)
            except httpx.TimeoutException:
                logger.warning("Open-Meteo request timed out (attempt %d)", attempt + 1)
                last_error = UpstreamError("The weather provider timed out.")
                continue
            except httpx.HTTPError as exc:
                logger.warning("Open-Meteo request failed: %r", exc)
                last_error = UpstreamError("Could not reach the weather provider.")
                continue

            status = response.status_code
            if status == 429:
                logger.warning("Open-Meteo rate limit reached (429)")
                raise UpstreamError("The weather provider rate limit was reached.")
            if status >= 500:
                logger.warning("Open-Meteo server error (%d)", status)
                last_error = UpstreamError(f"The weather provider failed ({status}).")
                continue
            if status != 200:
                logger.warning(
                    "Open-Meteo rejected the request (%d): %s",
                    status,
                    response.text[:300],
                )
                raise UpstreamError(
                    f"The weather provider rejected the request ({status})."
                )

            try:
                payload = response.json()
            except ValueError as exc:
                logger.warning("Open-Meteo sent invalid JSON")
                raise UpstreamError("The weather provider sent invalid JSON.") from exc
            if not isinstance(payload, dict) or payload.get("error"):
                logger.warning("Open-Meteo returned an error: %.300s", payload)
                raise UpstreamError("The weather provider returned an error.")
            return payload
        raise last_error


def parse_forecast(payload: dict[str, Any], days: int) -> Forecast:
    """Turn an Open-Meteo response into a Forecast, or raise UpstreamError."""
    try:
        return _parse(payload, days)
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        logger.warning("Open-Meteo data was unusable: %r", exc)
        raise UpstreamError("The weather provider returned unusable data.") from exc


def _parse(payload: dict[str, Any], days: int) -> Forecast:
    timezone_name = str(payload["timezone"])
    ZoneInfo(timezone_name)  # must be a real IANA name: the frontend relies on it
    tz = dt.timezone(dt.timedelta(seconds=int(payload["utc_offset_seconds"])))

    cur = payload["current"]
    now = _local(cur["time"], tz)
    hour_start = now.replace(minute=0, second=0, microsecond=0)

    hrs = payload["hourly"]
    times = [_local(t, tz) for t in hrs["time"]]
    start = times.index(hour_start)  # ValueError if the current hour is missing
    if start + HOURLY_COUNT > len(times):
        raise ValueError("not enough hourly data")

    hourly = [
        HourlyData(
            time=times[i],
            temperature=_required(hrs["temperature_2m"][i]),
            precip_probability=_optional(hrs["precipitation_probability"][i]),
            precip_amount=_optional(hrs["precipitation"][i]),
            wind_speed=_required(hrs["wind_speed_10m"][i]),
            weather_code=int(_required(hrs["weather_code"][i])),
            is_day=bool(_required(hrs["is_day"][i])),
            visibility=_visibility_km(hrs["visibility"][i]),
        )
        for i in range(start, start + HOURLY_COUNT)
    ]

    current = CurrentData(
        time=now,
        temperature=_required(cur["temperature_2m"]),
        feels_like=_required(cur["apparent_temperature"]),
        humidity=_required(cur["relative_humidity_2m"]),
        wind_speed=_required(cur["wind_speed_10m"]),
        wind_direction=_required(cur["wind_direction_10m"]),
        pressure=_required(cur["pressure_msl"]),
        uv_index=_optional(hrs["uv_index"][start]),
        visibility=hourly[0].visibility,
        weather_code=int(_required(cur["weather_code"])),
        is_day=bool(_required(cur["is_day"])),
    )

    day = payload["daily"]
    if len(day["time"]) < days:
        raise ValueError("not enough daily data")
    daily: list[DailyData] = []
    for i in range(days):
        date = dt.date.fromisoformat(day["time"][i])
        daily.append(
            DailyData(
                date=date,
                temp_max=_required(day["temperature_2m_max"][i]),
                temp_min=_required(day["temperature_2m_min"][i]),
                precip_probability=_optional(day["precipitation_probability_max"][i]),
                wind_speed=_required(day["wind_speed_10m_max"][i]),
                sunrise=_sun_time(day["sunrise"][i], date, tz, dt.time(0, 0)),
                sunset=_sun_time(day["sunset"][i], date, tz, dt.time(23, 59)),
                weather_code=int(_required(day["weather_code"][i])),
                uv_index_max=_optional(day["uv_index_max"][i]),
            )
        )

    return Forecast(timezone=timezone_name, current=current, hourly=hourly, daily=daily)


def _local(text: str, tz: dt.tzinfo) -> dt.datetime:
    parsed = dt.datetime.fromisoformat(text)
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=tz)
    return parsed.astimezone(tz)


def _required(value: float | None) -> float:
    if value is None:
        raise ValueError("missing required value")
    return float(value)


def _optional(value: float | None) -> float:
    """Series that may legitimately be null (for example probabilities far out)."""
    return 0.0 if value is None else float(value)


def _visibility_km(metres: float | None) -> float:
    # Unknown visibility is treated as unobstructed so it can never raise a
    # false fog alert.
    return 10.0 if metres is None else round(float(metres) / 1000.0, 2)


def _sun_time(
    value: str | None, date: dt.date, tz: dt.tzinfo, fallback: dt.time
) -> dt.datetime:
    # Polar day/night: the sun neither rises nor sets, and Open-Meteo sends null.
    if value is None:
        return dt.datetime.combine(date, fallback, tzinfo=tz)
    return _local(value, tz)