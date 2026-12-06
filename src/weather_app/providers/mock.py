"""Deterministic mock provider for frontend integration.

The same (lat, lon) always yields the same weather pattern, but every
timestamp is computed from the clock at call time (nothing is hardcoded), so
the data always looks current. Replaced by Open-Meteo without touching the
API: it implements the same WeatherProvider protocol.
"""

import datetime as dt
import hashlib
import math
import random
from collections.abc import Callable
from dataclasses import dataclass
from zoneinfo import ZoneInfo

from weather_app.providers.base import (
    CurrentData,
    DailyData,
    Forecast,
    HourlyData,
)

_WARM_POOL = [0, 0, 1, 2, 2, 3, 3, 45, 61, 63, 80, 95]
_COLD_POOL = [2, 3, 3, 45, 71, 73, 0]
_PRECIP_PROBABILITY = {
    0: (0, 5), 1: (0, 8), 2: (5, 20), 3: (10, 30), 45: (10, 25),
    61: (60, 85), 63: (70, 90), 80: (60, 85), 95: (75, 95),
    71: (60, 85), 73: (70, 90),
}  # fmt: skip
_PRECIP_AMOUNT_MM = {61: 0.6, 63: 1.8, 80: 1.2, 95: 3.0, 71: 0.4, 73: 1.0}
_VISIBILITY_KM = {45: 1.5, 61: 6.0, 63: 5.0, 80: 6.0, 95: 5.0, 71: 3.0, 73: 2.5}
_UV_CLOUD_SCALE = {0: 1.0, 1: 0.95, 2: 0.8, 3: 0.5, 45: 0.3}  # others: 0.3
_WET_CODES = {45, 61, 63, 80, 95, 71, 73}
_SUNRISE = dt.time(6, 30)
_SUNSET = dt.time(17, 45)
_HOURLY_COUNT = 48


@dataclass(frozen=True, slots=True)
class _DayPlan:
    offset: float
    code: int
    precip_probability: int
    wind: float
    wind_direction: float
    humidity: float
    pressure: float


def _seed(lat: float, lon: float) -> int:
    digest = hashlib.sha256(f"{lat:.2f},{lon:.2f}".encode()).digest()
    return int.from_bytes(digest[:8], "big")


def _utc_now() -> dt.datetime:
    return dt.datetime.now(dt.UTC)


class MockWeatherProvider:
    name = "mock"

    def __init__(
        self,
        timezone: str = "Asia/Kolkata",
        clock: Callable[[], dt.datetime] | None = None,
    ) -> None:
        self._timezone_name = timezone
        self._tz = ZoneInfo(timezone)
        self._clock = clock or _utc_now

    async def fetch_forecast(self, lat: float, lon: float, days: int) -> Forecast:
        tz = self._tz
        now = self._clock().astimezone(tz).replace(minute=0, second=0, microsecond=0)
        today = now.date()
        rng = random.Random(_seed(lat, lon))

        base = 30.0 - abs(lat) * 0.45 + rng.uniform(-3.0, 3.0)
        pool = _WARM_POOL if base >= 3.0 else _COLD_POOL

        plans: list[_DayPlan] = []
        trend = 0.0
        for _ in range(max(days, 3)):  # hourly always spans up to 3 dates
            trend += rng.uniform(-1.5, 1.5)
            code = rng.choice(pool)
            low, high = _PRECIP_PROBABILITY[code]
            wet_bonus = 15.0 if code in _WET_CODES else 0.0
            plans.append(
                _DayPlan(
                    offset=trend,
                    code=code,
                    precip_probability=rng.randint(low, high),
                    wind=rng.uniform(6.0, 22.0),
                    wind_direction=rng.uniform(0.0, 360.0),
                    humidity=min(95.0, rng.uniform(40.0, 80.0) + wet_bonus),
                    pressure=rng.uniform(1008.0, 1018.0) - (6.0 if code == 95 else 0.0),
                )
            )

        def temp_at(plan: _DayPlan, hour: int) -> float:
            return base + plan.offset + 5.0 * math.sin(2 * math.pi * (hour - 9) / 24)

        def sun_times(day: dt.date) -> tuple[dt.datetime, dt.datetime]:
            return (
                dt.datetime.combine(day, _SUNRISE, tzinfo=tz),
                dt.datetime.combine(day, _SUNSET, tzinfo=tz),
            )

        hourly: list[HourlyData] = []
        for i in range(_HOURLY_COUNT):
            t = now + dt.timedelta(hours=i)
            plan = plans[(t.date() - today).days]
            sunrise, sunset = sun_times(t.date())
            hourly.append(
                HourlyData(
                    time=t,
                    temperature=round(temp_at(plan, t.hour), 1),
                    precip_probability=plan.precip_probability,
                    precip_amount=_PRECIP_AMOUNT_MM.get(plan.code, 0.0),
                    wind_speed=round(plan.wind, 1),
                    weather_code=plan.code,
                    is_day=sunrise <= t < sunset,
                )
            )

        daily: list[DailyData] = []
        for i in range(days):
            day = today + dt.timedelta(days=i)
            plan = plans[i]
            temps = [temp_at(plan, h) for h in range(24)]
            sunrise, sunset = sun_times(day)
            daily.append(
                DailyData(
                    date=day,
                    temp_max=round(max(temps), 1),
                    temp_min=round(min(temps), 1),
                    precip_probability=plan.precip_probability,
                    wind_speed=round(plan.wind, 1),
                    sunrise=sunrise,
                    sunset=sunset,
                    weather_code=plan.code,
                )
            )

        plan = plans[0]
        temperature = temp_at(plan, now.hour)
        humidity = max(
            20.0,
            min(
                100.0,
                plan.humidity - (temp_at(plan, now.hour) - base - plan.offset) * 1.5,
            ),
        )
        sunrise, sunset = sun_times(today)
        is_day = sunrise <= now < sunset
        day_fraction = (now.hour - 6.5) / (17.75 - 6.5)
        uv = 0.0
        if is_day and 0.0 < day_fraction < 1.0:
            uv = (
                9.0
                * math.sin(math.pi * day_fraction)
                * _UV_CLOUD_SCALE.get(plan.code, 0.3)
            )

        current = CurrentData(
            time=now,
            temperature=round(temperature, 1),
            feels_like=round(
                temperature + (humidity - 50.0) * 0.03 - plan.wind * 0.05, 1
            ),
            humidity=round(humidity),
            wind_speed=round(plan.wind, 1),
            wind_direction=round(plan.wind_direction),
            pressure=round(plan.pressure, 1),
            uv_index=round(uv, 1),
            visibility=_VISIBILITY_KM.get(plan.code, 10.0),
            weather_code=plan.code,
            is_day=is_day,
        )
        return Forecast(
            timezone=self._timezone_name,
            current=current,
            hourly=hourly,
            daily=daily,
        )