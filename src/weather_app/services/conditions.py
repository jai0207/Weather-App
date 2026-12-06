"""WMO weather interpretation codes -> the frontend's seven condition codes."""

from weather_app.schemas import Condition, ConditionCode

_WMO: dict[int, tuple[ConditionCode, str]] = {
    0: ("clear", "Clear sky"),
    1: ("clear", "Mainly clear"),
    2: ("partly_cloudy", "Partly cloudy"),
    3: ("cloudy", "Overcast"),
    45: ("fog", "Fog"),
    48: ("fog", "Depositing rime fog"),
    51: ("rain", "Light drizzle"),
    53: ("rain", "Moderate drizzle"),
    55: ("rain", "Dense drizzle"),
    56: ("rain", "Light freezing drizzle"),
    57: ("rain", "Dense freezing drizzle"),
    61: ("rain", "Slight rain"),
    63: ("rain", "Moderate rain"),
    65: ("rain", "Heavy rain"),
    66: ("rain", "Light freezing rain"),
    67: ("rain", "Heavy freezing rain"),
    71: ("snow", "Slight snowfall"),
    73: ("snow", "Moderate snowfall"),
    75: ("snow", "Heavy snowfall"),
    77: ("snow", "Snow grains"),
    80: ("rain", "Slight rain showers"),
    81: ("rain", "Moderate rain showers"),
    82: ("rain", "Violent rain showers"),
    85: ("snow", "Slight snow showers"),
    86: ("snow", "Heavy snow showers"),
    95: ("thunderstorm", "Thunderstorm"),
    96: ("thunderstorm", "Thunderstorm with slight hail"),
    99: ("thunderstorm", "Thunderstorm with heavy hail"),
}
_FALLBACK: tuple[ConditionCode, str] = ("cloudy", "Cloudy")


def condition_from_wmo(weather_code: int, is_day: bool) -> Condition:
    code, label = _WMO.get(weather_code, _FALLBACK)
    return Condition(code=code, label=label, is_day=is_day)