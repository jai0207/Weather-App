import asyncio
from collections.abc import Coroutine
from typing import Any

import pytest

from conftest import fixed_clock
from weather_app.errors import UpstreamError
from weather_app.providers.base import Forecast
from weather_app.providers.mock import MockWeatherProvider
from weather_app.schemas import CityRef
from weather_app.services.cache import TTLCache
from weather_app.services.weather import CachedForecast, CacheKey, WeatherService


class FakeClock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


class ControlledProvider:
    """Mock data, with switches for failure, latency and call counting."""

    name = "controlled"

    def __init__(self) -> None:
        self._inner = MockWeatherProvider(clock=fixed_clock)
        self.calls = 0
        self.fail = False
        self.delay = 0.0
        self._active = 0
        self.peak_concurrency = 0

    async def fetch_forecast(self, lat: float, lon: float, days: int) -> Forecast:
        self.calls += 1
        self._active += 1
        self.peak_concurrency = max(self.peak_concurrency, self._active)
        try:
            if self.delay:
                await asyncio.sleep(self.delay)
            if self.fail:
                raise UpstreamError()
            return await self._inner.fetch_forecast(lat, lon, days)
        finally:
            self._active -= 1


def run(coro: Coroutine[Any, Any, Any]) -> Any:
    return asyncio.run(coro)


def make_service(
    provider: ControlledProvider,
    clock: FakeClock | None = None,
    **kwargs: Any,
) -> WeatherService:
    cache: TTLCache[CacheKey, CachedForecast] = TTLCache(
        ttl_seconds=600, clock=clock or FakeClock()
    )
    return WeatherService(provider, cache, clock=fixed_clock, **kwargs)


def weather(service: WeatherService, lat: float = 23.02, lon: float = 76.72) -> Any:
    return service.get_weather(lat=lat, lon=lon, units="metric")


def test_fresh_cache_avoids_a_second_provider_call() -> None:
    provider = ControlledProvider()
    service = make_service(provider)

    run(weather(service))
    run(weather(service))

    assert provider.calls == 1


def test_expired_entry_is_refetched_when_provider_is_healthy() -> None:
    provider, clock = ControlledProvider(), FakeClock()
    service = make_service(provider, clock)
    run(weather(service))

    clock.now = 601
    response = run(weather(service))

    assert provider.calls == 2
    assert response.meta.is_stale is False


def test_nearby_coordinates_share_one_cache_entry() -> None:
    provider = ControlledProvider()
    service = make_service(provider)

    run(weather(service, 23.021, 76.724))
    run(weather(service, 23.024, 76.716))

    assert provider.calls == 1


def test_units_are_part_of_the_cache_key() -> None:
    provider = ControlledProvider()
    service = make_service(provider)

    run(service.get_weather(lat=1, lon=1, units="metric"))
    run(service.get_weather(lat=1, lon=1, units="imperial"))

    assert provider.calls == 2


def test_stale_data_is_served_when_provider_fails_after_ttl() -> None:
    provider, clock = ControlledProvider(), FakeClock()
    service = make_service(provider, clock)
    first = run(weather(service))

    clock.now = 700  # past the 600 s TTL
    provider.fail = True
    stale = run(weather(service))

    assert stale.meta.is_stale is True
    assert stale.meta.fetched_at == first.meta.fetched_at
    assert stale.current == first.current
    assert provider.calls == 2


def test_service_recovers_from_stale_when_provider_returns() -> None:
    provider, clock = ControlledProvider(), FakeClock()
    service = make_service(provider, clock)
    run(weather(service))
    clock.now = 700
    provider.fail = True
    assert run(weather(service)).meta.is_stale is True

    provider.fail = False
    assert run(weather(service)).meta.is_stale is False


def test_stale_data_older_than_max_age_is_not_served() -> None:
    provider, clock = ControlledProvider(), FakeClock()
    service = make_service(provider, clock, stale_max_age=1000)
    run(weather(service))

    clock.now = 1500
    provider.fail = True

    with pytest.raises(UpstreamError):
        run(weather(service))


def test_failure_without_any_cached_data_raises() -> None:
    provider = ControlledProvider()
    provider.fail = True
    service = make_service(provider)

    with pytest.raises(UpstreamError):
        run(weather(service))


def cities(count: int) -> list[CityRef]:
    return [
        CityRef(id=f"c{i}", name=f"City {i}", lat=10.0 + i, lon=20.0 + i)
        for i in range(count)
    ]


def test_summaries_run_concurrently_but_capped_by_the_semaphore() -> None:
    provider = ControlledProvider()
    provider.delay = 0.02
    service = make_service(provider, max_concurrency=2)

    summaries = run(service.get_summaries(cities(6), "metric"))

    assert [s.id for s in summaries] == [f"c{i}" for i in range(6)]
    assert provider.calls == 6
    assert provider.peak_concurrency == 2  # parallel, but never more than 2


def test_summaries_serve_stale_data_when_provider_fails() -> None:
    provider, clock = ControlledProvider(), FakeClock()
    service = make_service(provider, clock)
    fresh = run(service.get_summaries(cities(2), "metric"))

    clock.now = 700
    provider.fail = True
    stale = run(service.get_summaries(cities(2), "metric"))

    assert stale == fresh


def test_summaries_raise_when_every_city_fails() -> None:
    provider = ControlledProvider()
    provider.fail = True
    service = make_service(provider)

    with pytest.raises(UpstreamError):
        run(service.get_summaries(cities(3), "metric"))