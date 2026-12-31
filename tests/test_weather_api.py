from typing import Any

import pytest
from fastapi.testclient import TestClient

from conftest import fixed_clock
from weather_app.config import Settings
from weather_app.errors import UpstreamError
from weather_app.main import create_app
from weather_app.providers.base import Forecast
from weather_app.providers.mock import MockWeatherProvider

SEVEN_CODES = {
    "clear",
    "partly_cloudy",
    "cloudy",
    "rain",
    "thunderstorm",
    "snow",
    "fog",
}
CONDITION_KEYS = {"code", "label", "isDay"}
ASHTA = {"lat": 23.02, "lon": 76.72}


def test_weather_matches_the_frontend_contract(client: TestClient) -> None:
    response = client.get("/weather", params=ASHTA)

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "location",
        "units",
        "current",
        "hourly",
        "daily",
        "alerts",
        "meta",
    }
    assert set(body["location"]) == {
        "name",
        "region",
        "country",
        "lat",
        "lon",
        "timezone",
    }
    assert set(body["units"]) == {"temperature", "speed", "precipitation", "pressure"}
    assert set(body["current"]) == {
        "time",
        "temperature",
        "feelsLike",
        "humidity",
        "windSpeed",
        "windDirection",
        "pressure",
        "uvIndex",
        "visibility",
        "condition",
        "headline",
        "summary",
    }
    assert set(body["hourly"][0]) == {
        "time",
        "temperature",
        "precipProbability",
        "precipAmount",
        "windSpeed",
        "condition",
    }
    assert set(body["daily"][0]) == {
        "date",
        "tempMax",
        "tempMin",
        "precipProbability",
        "windSpeed",
        "sunrise",
        "sunset",
        "condition",
        "headline",
        "summary",
    }
    assert set(body["meta"]) == {"fetchedAt", "isStale", "provider"}
    assert isinstance(body["alerts"], list)
    assert set(body["current"]["condition"]) == CONDITION_KEYS


def test_default_lengths_and_every_condition_code_is_allowed(
    client: TestClient,
) -> None:
    body = client.get("/weather", params=ASHTA).json()

    assert len(body["hourly"]) == 48
    assert len(body["daily"]) == 7
    codes = {body["current"]["condition"]["code"]}
    codes |= {h["condition"]["code"] for h in body["hourly"]}
    codes |= {d["condition"]["code"] for d in body["daily"]}
    assert codes <= SEVEN_CODES


@pytest.mark.parametrize("days", [1, 3, 16])
def test_days_parameter_controls_daily_length(client: TestClient, days: int) -> None:
    body = client.get("/weather", params={**ASHTA, "days": days}).json()

    assert len(body["daily"]) == days
    assert len(body["hourly"]) == 48


def test_timestamps_follow_the_location_time_zone(client: TestClient) -> None:
    body = client.get("/weather", params=ASHTA).json()

    assert body["location"]["timezone"] == "Asia/Kolkata"
    assert body["current"]["time"] == "2026-12-05T14:00:00+05:30"
    assert body["hourly"][0]["time"] == "2026-12-05T14:00:00+05:30"
    assert body["daily"][0]["date"] == "2026-12-05"
    assert body["daily"][0]["sunrise"].endswith("+05:30")


def test_metric_and_imperial_units(client: TestClient) -> None:
    metric = client.get("/weather", params={**ASHTA, "units": "metric"}).json()
    imperial = client.get("/weather", params={**ASHTA, "units": "imperial"}).json()

    assert metric["units"] == {
        "temperature": "C",
        "speed": "km/h",
        "precipitation": "mm",
        "pressure": "hPa",
    }
    assert imperial["units"] == {
        "temperature": "F",
        "speed": "mph",
        "precipitation": "in",
        "pressure": "inHg",
    }
    celsius = metric["current"]["temperature"]
    assert imperial["current"]["temperature"] == pytest.approx(
        celsius * 9 / 5 + 32, abs=0.15
    )
    assert imperial["current"]["windSpeed"] == pytest.approx(
        metric["current"]["windSpeed"] / 1.609344, abs=0.1
    )


def test_headlines_and_summaries_are_human_readable(client: TestClient) -> None:
    body = client.get("/weather", params=ASHTA).json()

    assert body["current"]["headline"]
    assert "°C" in body["current"]["summary"]
    assert all(d["headline"] and d["summary"] for d in body["daily"])


def test_location_hints_are_echoed_and_defaulted(client: TestClient) -> None:
    hinted = client.get(
        "/weather",
        params={**ASHTA, "name": "Ashta", "region": "Madhya Pradesh", "country": "IN"},
    ).json()["location"]
    bare = client.get("/weather", params=ASHTA).json()["location"]

    assert (hinted["name"], hinted["region"], hinted["country"]) == (
        "Ashta",
        "Madhya Pradesh",
        "IN",
    )
    assert bare["name"] == "23.02, 76.72"
    assert (bare["region"], bare["country"]) == ("", "")


@pytest.mark.parametrize(
    "params",
    [
        {"lat": 91, "lon": 0},
        {"lat": -91, "lon": 0},
        {"lat": 0, "lon": 181},
        {"lat": "abc", "lon": 0},
        {"lat": "nan", "lon": 0},
        {"lat": 0},
        {"lon": 0},
        {"lat": 0, "lon": 0, "units": "kelvin"},
        {"lat": 0, "lon": 0, "days": 0},
        {"lat": 0, "lon": 0, "days": 17},
        {"lat": 0, "lon": 0, "name": "x" * 101},
    ],
)
def test_invalid_query_parameters_return_the_error_shape(
    client: TestClient, params: dict[str, object]
) -> None:
    response = client.get("/weather", params=params)

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert error["message"]
    assert error["retryable"] is False


def test_summary_keeps_request_order_and_shape(client: TestClient) -> None:
    cities = [
        {"id": "indore", "name": "Indore", "lat": 22.72, "lon": 75.86},
        {"id": "ashta", "name": "Ashta", "lat": 23.02, "lon": 76.72},
        {"id": "bhopal", "name": "Bhopal", "lat": 23.26, "lon": 77.41},
    ]

    response = client.post("/weather/summary", json={"cities": cities})

    assert response.status_code == 200
    body = response.json()
    assert [c["id"] for c in body] == ["indore", "ashta", "bhopal"]
    assert [c["name"] for c in body] == ["Indore", "Ashta", "Bhopal"]
    for item in body:
        assert set(item) == {
            "id",
            "name",
            "temperature",
            "tempMax",
            "tempMin",
            "condition",
        }
        assert set(item["condition"]) == CONDITION_KEYS
        assert item["condition"]["code"] in SEVEN_CODES
        assert item["tempMax"] >= item["tempMin"]


def test_summary_supports_imperial_units(client: TestClient) -> None:
    city = {"id": "a", "name": "A", **ASHTA}

    metric = client.post("/weather/summary", json={"cities": [city]}).json()[0]
    imperial = client.post(
        "/weather/summary", params={"units": "imperial"}, json={"cities": [city]}
    ).json()[0]

    assert imperial["temperature"] == pytest.approx(
        metric["temperature"] * 9 / 5 + 32, abs=0.15
    )


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"cities": []},
        {"cities": [{"id": "", "name": "A", "lat": 1, "lon": 1}]},
        {"cities": [{"id": "a", "name": "A", "lat": 91, "lon": 1}]},
        {"cities": [{"id": "a", "name": "A", "lat": 1}]},
        {"cities": [{"id": "a", "name": "A", "lat": 1, "lon": 1}] * 21},
    ],
)
def test_summary_validation(client: TestClient, body: dict[str, object]) -> None:
    response = client.post("/weather/summary", json=body)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_summary_ignores_extra_city_fields(client: TestClient) -> None:
    city = {"id": "a", "name": "A", **ASHTA, "pinned": True}

    assert client.post("/weather/summary", json={"cities": [city]}).status_code == 200


def test_unknown_route_uses_the_error_shape(client: TestClient) -> None:
    response = client.get("/nope")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


class SwitchableProvider:
    """Mock weather that fails for chosen latitudes, or entirely."""

    name = "switchable"

    def __init__(self) -> None:
        self._inner = MockWeatherProvider(clock=fixed_clock)
        self.fail_all = False
        self.fail_lats: set[float] = set()

    async def fetch_forecast(self, lat: float, lon: float, days: int) -> Forecast:
        if self.fail_all or lat in self.fail_lats:
            raise UpstreamError()
        return await self._inner.fetch_forecast(lat, lon, days)


def make_client(provider: SwitchableProvider, **settings: Any) -> TestClient:
    config = Settings(_env_file=None, weather_provider="mock", **settings)
    return TestClient(create_app(config, provider=provider, clock=fixed_clock))


def test_provider_failure_returns_502_with_the_error_shape() -> None:
    provider = SwitchableProvider()
    provider.fail_all = True

    with make_client(provider) as client:
        response = client.get("/weather", params=ASHTA)

    assert response.status_code == 502
    assert response.json() == {
        "error": {
            "code": "upstream_unavailable",
            "message": "The weather provider is unavailable.",
            "retryable": True,
        }
    }


def test_stale_cache_is_served_with_is_stale_flag() -> None:
    provider = SwitchableProvider()

    with make_client(provider, cache_ttl_seconds=0) as client:  # always expired
        fresh = client.get("/weather", params=ASHTA).json()
        provider.fail_all = True
        stale = client.get("/weather", params=ASHTA)

    assert stale.status_code == 200
    assert fresh["meta"]["isStale"] is False
    assert stale.json()["meta"]["isStale"] is True
    assert stale.json()["current"] == fresh["current"]


def test_summary_skips_failed_cities_and_keeps_order() -> None:
    provider = SwitchableProvider()
    provider.fail_lats = {11.0}
    cities = [
        {"id": "a", "name": "A", "lat": 10.0, "lon": 1},
        {"id": "b", "name": "B", "lat": 11.0, "lon": 1},
        {"id": "c", "name": "C", "lat": 12.0, "lon": 1},
    ]

    with make_client(provider) as client:
        response = client.post("/weather/summary", json={"cities": cities})

    assert response.status_code == 200
    assert [c["id"] for c in response.json()] == ["a", "c"]


def test_summary_returns_502_when_every_city_fails() -> None:
    provider = SwitchableProvider()
    provider.fail_all = True

    with make_client(provider) as client:
        response = client.post(
            "/weather/summary",
            json={"cities": [{"id": "a", "name": "A", **ASHTA}]},
        )

    assert response.status_code == 502
    assert response.json()["error"]["code"] == "upstream_unavailable"