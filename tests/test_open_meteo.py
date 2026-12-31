import asyncio
import datetime as dt
from collections.abc import Callable
from typing import Any

import httpx
import pytest

from conftest import fixed_clock
from weather_app.config import Settings
from weather_app.errors import UpstreamError
from weather_app.providers import build_provider
from weather_app.providers.mock import MockWeatherProvider
from weather_app.providers.open_meteo import OpenMeteoProvider, parse_forecast
from weather_app.services.cache import TTLCache
from weather_app.services.weather import WeatherService

OFFSET_SECONDS = 19800  # +05:30


def make_payload(
    forecast_days: int = 7, now: str = "2026-12-05T14:15"
) -> dict[str, Any]:
    """A realistic Open-Meteo response for Asia/Kolkata (hourly starts at 00:00)."""
    start = dt.datetime(2026, 12, 5)
    hours = 24 * forecast_days
    times = [
        (start + dt.timedelta(hours=i)).strftime("%Y-%m-%dT%H:%M") for i in range(hours)
    ]
    dates = [
        (start + dt.timedelta(days=i)).strftime("%Y-%m-%d")
        for i in range(forecast_days)
    ]

    def hourly(fn: Callable[[int], float | int]) -> list[float | int]:
        return [fn(i) for i in range(hours)]

    def daily(value: Any) -> list[Any]:
        return [value] * forecast_days

    return {
        "latitude": 23.0,
        "longitude": 76.75,
        "utc_offset_seconds": OFFSET_SECONDS,
        "timezone": "Asia/Kolkata",
        "timezone_abbreviation": "GMT+5:30",
        "current": {
            "time": now,
            "interval": 900,
            "temperature_2m": 24.5,
            "relative_humidity_2m": 41,
            "apparent_temperature": 23.1,
            "is_day": 1,
            "weather_code": 2,
            "pressure_msl": 1014.2,
            "wind_speed_10m": 9.4,
            "wind_direction_10m": 280,
        },
        "hourly": {
            "time": times,
            "temperature_2m": hourly(lambda i: 20.0 + (i % 24) / 2),
            "precipitation_probability": hourly(lambda i: 10),
            "precipitation": hourly(lambda i: 0.0),
            "wind_speed_10m": hourly(lambda i: 8.0),
            "weather_code": hourly(lambda i: 3),
            "is_day": hourly(lambda i: 1 if 7 <= i % 24 < 18 else 0),
            "visibility": hourly(lambda i: 24140.0),
            "uv_index": hourly(lambda i: 5.5 if i % 24 == 14 else 1.0),
        },
        "daily": {
            "time": dates,
            "weather_code": daily(3),
            "temperature_2m_max": daily(28.4),
            "temperature_2m_min": daily(14.2),
            "precipitation_probability_max": daily(20),
            "wind_speed_10m_max": daily(15.6),
            "sunrise": [f"{d}T06:58" for d in dates],
            "sunset": [f"{d}T17:55" for d in dates],
            "uv_index_max": daily(6.4),
        },
    }


class Upstream:
    """A fake Open-Meteo server: replays scripted responses and records requests."""

    def __init__(self, *responses: httpx.Response | Exception) -> None:
        self.responses = list(responses)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        item = self.responses[min(len(self.requests), len(self.responses)) - 1]
        if isinstance(item, Exception):
            raise item
        return item


def ok(payload: dict[str, Any] | None = None) -> httpx.Response:
    return httpx.Response(200, json=payload or make_payload())


def fetch(upstream: Upstream, days: int = 7, attempts: int = 2) -> Any:
    async def run() -> Any:
        transport = httpx.MockTransport(upstream)
        async with httpx.AsyncClient(transport=transport) as client:
            provider = OpenMeteoProvider(client, attempts=attempts, retry_delay=0)
            return await provider.fetch_forecast(23.02, 76.72, days)

    return asyncio.run(run())


def test_parse_maps_current_hourly_and_daily() -> None:
    forecast = parse_forecast(make_payload(), days=7)

    assert forecast.timezone == "Asia/Kolkata"
    assert forecast.current.time.isoformat() == "2026-12-05T14:15:00+05:30"
    assert forecast.current.temperature == 24.5
    assert forecast.current.feels_like == 23.1
    assert forecast.current.humidity == 41
    assert forecast.current.pressure == 1014.2
    assert forecast.current.weather_code == 2
    assert forecast.current.is_day is True
    assert forecast.current.uv_index == 5.5  # hourly value at 14:00
    assert forecast.current.visibility == 24.14  # metres -> km

    assert len(forecast.hourly) == 48
    assert forecast.hourly[0].time.isoformat() == "2026-12-05T14:00:00+05:30"
    assert forecast.hourly[-1].time.isoformat() == "2026-12-07T13:00:00+05:30"

    assert len(forecast.daily) == 7
    assert forecast.daily[0].date == dt.date(2026, 12, 5)
    assert forecast.daily[0].temp_max == 28.4
    assert forecast.daily[0].sunrise.isoformat() == "2026-12-05T06:58:00+05:30"
    assert forecast.daily[0].uv_index_max == 6.4


def test_daily_is_trimmed_to_requested_days() -> None:
    forecast = parse_forecast(make_payload(forecast_days=3), days=1)

    assert len(forecast.daily) == 1
    assert len(forecast.hourly) == 48


def test_null_optional_values_do_not_fail_or_raise_false_alerts() -> None:
    payload = make_payload()
    payload["hourly"]["precipitation_probability"] = [None] * 168
    payload["hourly"]["visibility"] = [None] * 168
    payload["hourly"]["uv_index"] = [None] * 168
    payload["daily"]["sunrise"] = [None] * 7  # polar day/night
    payload["daily"]["sunset"] = [None] * 7

    forecast = parse_forecast(payload, days=7)

    assert forecast.hourly[0].precip_probability == 0.0
    assert forecast.hourly[0].visibility == 10.0  # unknown is not "dense fog"
    assert forecast.current.uv_index == 0.0
    assert forecast.daily[0].sunrise.isoformat() == "2026-12-05T00:00:00+05:30"


@pytest.mark.parametrize(
    "mutate",
    [
        lambda p: p["current"].update(temperature_2m=None),
        lambda p: p["hourly"].update(temperature_2m=[None] * 168),
        lambda p: p["daily"].update(weather_code=[None] * 7),
        lambda p: p.pop("hourly"),
        lambda p: p.update(timezone="Not/AZone"),
        lambda p: p.update(utc_offset_seconds="soon"),
        lambda p: p["current"].update(time="2026-12-30T14:00"),  # not in hourly
    ],
    ids=[
        "null-current-temp",
        "null-hourly-temp",
        "null-daily-code",
        "missing-hourly",
        "bad-timezone",
        "bad-offset",
        "current-hour-missing",
    ],
)
def test_unusable_data_raises_upstream_error(mutate: Callable[[Any], Any]) -> None:
    payload = make_payload()
    mutate(payload)

    with pytest.raises(UpstreamError):
        parse_forecast(payload, days=7)


def test_request_asks_for_metric_data_with_auto_timezone() -> None:
    upstream = Upstream(ok())

    fetch(upstream, days=7)

    params = upstream.requests[0].url.params
    assert params["latitude"] == "23.02"
    assert params["longitude"] == "76.72"
    assert params["timezone"] == "auto"
    assert params["forecast_days"] == "7"
    assert params["temperature_unit"] == "celsius"
    assert params["wind_speed_unit"] == "kmh"
    assert params["precipitation_unit"] == "mm"
    assert {"temperature_2m", "weather_code", "pressure_msl"} <= set(
        params["current"].split(",")
    )
    assert {"visibility", "uv_index", "precipitation"} <= set(
        params["hourly"].split(",")
    )
    assert {"sunrise", "sunset", "uv_index_max"} <= set(params["daily"].split(","))


def test_short_forecasts_still_request_three_days() -> None:
    upstream = Upstream(ok(make_payload(forecast_days=3)))

    forecast = fetch(upstream, days=1)

    assert upstream.requests[0].url.params["forecast_days"] == "3"
    assert len(forecast.daily) == 1


@pytest.mark.parametrize(
    ("responses", "expected_calls"),
    [
        ([httpx.ReadTimeout("slow")], 2),
        ([httpx.ConnectError("down")], 2),
        ([httpx.Response(500)], 2),
        ([httpx.Response(503)], 2),
        ([httpx.Response(429)], 1),  # rate limited: never retried
        ([httpx.Response(400, json={"error": True, "reason": "bad"})], 1),
        ([httpx.Response(200, content=b"<html>not json</html>")], 1),
        ([httpx.Response(200, json={"error": True, "reason": "oops"})], 1),
        ([httpx.Response(200, json=["not", "an", "object"])], 1),
    ],
    ids=[
        "timeout",
        "connect-error",
        "http-500",
        "http-503",
        "http-429",
        "http-400",
        "invalid-json",
        "error-flag",
        "wrong-json-type",
    ],
)
def test_upstream_failures_raise_upstream_error(
    responses: list[httpx.Response | Exception], expected_calls: int
) -> None:
    upstream = Upstream(*responses)

    with pytest.raises(UpstreamError) as caught:
        fetch(upstream)

    assert caught.value.status_code == 502
    assert caught.value.retryable is True
    assert len(upstream.requests) == expected_calls


def test_transient_failure_is_retried_once() -> None:
    upstream = Upstream(httpx.Response(503), ok())

    forecast = fetch(upstream)

    assert len(upstream.requests) == 2
    assert forecast.timezone == "Asia/Kolkata"


def test_service_builds_the_contract_from_open_meteo_data() -> None:
    async def run() -> Any:
        transport = httpx.MockTransport(Upstream(ok()))
        async with httpx.AsyncClient(transport=transport) as client:
            service = WeatherService(
                OpenMeteoProvider(client, retry_delay=0),
                TTLCache(ttl_seconds=600),
                clock=fixed_clock,
            )
            return await service.get_weather(
                lat=23.02, lon=76.72, units="metric", name="Ashta", country="IN"
            )

    response = asyncio.run(run())

    assert response.meta.provider == "open-meteo"
    assert response.meta.is_stale is False
    assert response.meta.fetched_at == "2026-12-05T14:00:00+05:30"
    assert response.location.timezone == "Asia/Kolkata"
    assert response.location.name == "Ashta"
    assert response.current.time == "2026-12-05T14:15:00+05:30"
    assert response.current.condition.code == "partly_cloudy"
    assert len(response.hourly) == 48
    assert len(response.daily) == 7
    assert response.daily[0].condition.code == "cloudy"


def test_factory_selects_provider_from_settings() -> None:
    client = httpx.AsyncClient()
    try:
        mock = build_provider(Settings(_env_file=None, weather_provider="mock"), client)
        live = build_provider(
            Settings(_env_file=None, weather_provider="open_meteo"), client
        )
    finally:
        asyncio.run(client.aclose())

    assert isinstance(mock, MockWeatherProvider)
    assert isinstance(live, OpenMeteoProvider)