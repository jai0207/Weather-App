"""Deterministic human-readable headlines and summaries (no AI in M1)."""

from weather_app.schemas import Condition, ConditionCode, Units

_CURRENT_HEADLINES: dict[ConditionCode, str] = {
    "clear": "Clear skies",
    "partly_cloudy": "Partly cloudy",
    "cloudy": "Overcast skies",
    "rain": "Rain in the area",
    "thunderstorm": "Thunderstorms nearby",
    "snow": "Snowfall",
    "fog": "Foggy conditions",
}
_DAILY_HEADLINES: dict[ConditionCode, str] = {
    "clear": "Clear and sunny",
    "partly_cloudy": "Partly cloudy day",
    "cloudy": "Overcast day",
    "rain": "Rain expected",
    "thunderstorm": "Thunderstorms expected",
    "snow": "Snow expected",
    "fog": "Fog expected",
}


def describe_current(
    condition: Condition,
    temperature: float,
    feels_like: float,
    humidity: float,
    wind_speed: float,
    units: Units,
) -> tuple[str, str]:
    headline = (
        "Clear night"
        if condition.code == "clear" and not condition.is_day
        else _CURRENT_HEADLINES[condition.code]
    )
    summary = (
        f"{condition.label} right now. It is {temperature:.0f}°{units.temperature}, "
        f"feeling like {feels_like:.0f}°{units.temperature}, with {humidity:.0f}% "
        f"humidity and winds of {wind_speed:.0f} {units.speed}."
    )
    return headline, summary


def describe_day(
    condition: Condition,
    temp_max: float,
    temp_min: float,
    precip_probability: float,
    wind_speed: float,
    units: Units,
) -> tuple[str, str]:
    headline = _DAILY_HEADLINES[condition.code]
    summary = (
        f"{condition.label}. High of {temp_max:.0f}°{units.temperature}, low of "
        f"{temp_min:.0f}°{units.temperature}, with a {precip_probability:.0f}% chance "
        f"of precipitation and winds up to {wind_speed:.0f} {units.speed}."
    )
    return headline, summary