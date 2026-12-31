"""What a weather provider hands to the service.

All values are METRIC (degC, km/h, mm, hPa, km). Unit conversion, condition
mapping and the human-readable text happen once, in the service, so every
provider (mock today, Open-Meteo next) produces an identical API response.

A provider must return at least 48 hourly entries starting at the current
local hour, and exactly `days` daily entries starting at the local date today.
All datetimes are timezone-aware in the location's own time zone.
"""

import datetime as dt
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True, slots=True)
class CurrentData:
    time: dt.datetime
    temperature: float
    feels_like: float
    humidity: float
    wind_speed: float
    wind_direction: float
    pressure: float
    uv_index: float
    visibility: float
    weather_code: int  # WMO code
    is_day: bool


@dataclass(frozen=True, slots=True)
class HourlyData:
    time: dt.datetime
    temperature: float
    precip_probability: float
    precip_amount: float
    wind_speed: float
    weather_code: int
    is_day: bool
    visibility: float = 10.0  # km


@dataclass(frozen=True, slots=True)
class DailyData:
    date: dt.date
    temp_max: float
    temp_min: float
    precip_probability: float
    wind_speed: float
    sunrise: dt.datetime
    sunset: dt.datetime
    weather_code: int
    uv_index_max: float = 0.0


@dataclass(frozen=True, slots=True)
class Forecast:
    timezone: str  # IANA name, e.g. "Asia/Kolkata"
    current: CurrentData
    hourly: list[HourlyData]
    daily: list[DailyData]


class WeatherProvider(Protocol):
    name: str

    async def fetch_forecast(self, lat: float, lon: float, days: int) -> Forecast:
        """Return a forecast, or raise errors.UpstreamError on any failure."""
        ...