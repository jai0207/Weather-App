import pytest

from weather_app.services.conditions import condition_from_wmo


@pytest.mark.parametrize(
    ("wmo", "expected"),
    [
        (0, "clear"),
        (1, "clear"),
        (2, "partly_cloudy"),
        (3, "cloudy"),
        (45, "fog"),
        (48, "fog"),
        (51, "rain"),
        (57, "rain"),
        (61, "rain"),
        (65, "rain"),
        (67, "rain"),
        (71, "snow"),
        (75, "snow"),
        (77, "snow"),
        (80, "rain"),
        (82, "rain"),
        (85, "snow"),
        (86, "snow"),
        (95, "thunderstorm"),
        (96, "thunderstorm"),
        (99, "thunderstorm"),
    ],
)
def test_wmo_codes_map_to_the_seven_frontend_conditions(
    wmo: int, expected: str
) -> None:
    assert condition_from_wmo(wmo, True).code == expected


def test_unknown_wmo_code_falls_back_to_cloudy() -> None:
    assert condition_from_wmo(999, True).code == "cloudy"


def test_is_day_is_passed_through_and_label_is_set() -> None:
    night = condition_from_wmo(63, False)

    assert night.is_day is False
    assert night.label == "Moderate rain"