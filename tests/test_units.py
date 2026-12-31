import pytest

from weather_app.services import units


def test_metric_values_pass_through() -> None:
    assert units.temperature(21.46, "metric") == 21.5
    assert units.speed(12.34, "metric") == 12.3
    assert units.pressure(1013.25, "metric") == pytest.approx(1013.25, abs=0.05)
    assert units.visibility(10.0, "metric") == 10.0


@pytest.mark.parametrize(
    ("celsius", "fahrenheit"), [(0, 32.0), (100, 212.0), (-40, -40.0), (21.5, 70.7)]
)
def test_celsius_to_fahrenheit(celsius: float, fahrenheit: float) -> None:
    assert units.temperature(celsius, "imperial") == fahrenheit


def test_imperial_conversions() -> None:
    assert units.speed(100, "imperial") == 62.1
    assert units.precipitation(25.4, "imperial") == 1.0
    assert units.pressure(1013.25, "imperial") == 29.92
    assert units.visibility(16.09344, "imperial") == 10.0


def test_unit_labels() -> None:
    assert units.unit_labels("metric").speed == "km/h"
    assert units.unit_labels("imperial").pressure == "inHg"