"""Pydantic models mirroring frontend/src/renderer/src/api/types.ts.

Python fields are snake_case; the JSON is camelCase (alias_generator). Field
names, nesting and the seven condition codes must stay identical to the
TypeScript contract.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

ConditionCode = Literal[
    "clear",
    "partly_cloudy",
    "cloudy",
    "rain",
    "thunderstorm",
    "snow",
    "fog",
]
UnitSystem = Literal["metric", "imperial"]

MAX_CITIES = 20


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Condition(ApiModel):
    code: ConditionCode
    label: str
    is_day: bool


class Location(ApiModel):
    name: str
    region: str
    country: str
    lat: float
    lon: float
    timezone: str


class Units(ApiModel):
    temperature: str
    speed: str
    precipitation: str
    pressure: str


class CurrentWeather(ApiModel):
    time: str
    temperature: float
    feels_like: float
    humidity: float
    wind_speed: float
    wind_direction: float
    pressure: float
    uv_index: float
    visibility: float
    condition: Condition
    headline: str
    summary: str


class HourlyForecast(ApiModel):
    time: str
    temperature: float
    precip_probability: float
    precip_amount: float
    wind_speed: float
    condition: Condition


class DailyForecast(ApiModel):
    date: str
    temp_max: float
    temp_min: float
    precip_probability: float
    wind_speed: float
    sunrise: str
    sunset: str
    condition: Condition
    headline: str
    summary: str


class WeatherAlert(ApiModel):
    id: str
    severity: Literal["advisory", "watch", "warning"]
    event: str
    headline: str
    description: str
    starts: str
    ends: str
    source: str


class WeatherMeta(ApiModel):
    fetched_at: str
    is_stale: bool
    provider: str


class WeatherResponse(ApiModel):
    location: Location
    units: Units
    current: CurrentWeather
    hourly: list[HourlyForecast]
    daily: list[DailyForecast]
    alerts: list[WeatherAlert]
    meta: WeatherMeta


class CityRef(ApiModel):
    id: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=100)
    lat: float = Field(ge=-90, le=90, allow_inf_nan=False)
    lon: float = Field(ge=-180, le=180, allow_inf_nan=False)


class SummaryRequest(ApiModel):
    cities: list[CityRef] = Field(min_length=1, max_length=MAX_CITIES)


class CitySummary(ApiModel):
    id: str
    name: str
    temperature: float
    temp_max: float
    temp_min: float
    condition: Condition