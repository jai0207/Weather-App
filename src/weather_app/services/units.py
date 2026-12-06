"""Metric -> requested unit system, plus the unit labels the frontend displays."""

from weather_app.schemas import Units, UnitSystem

_LABELS = {
    "metric": Units(temperature="C", speed="km/h", precipitation="mm", pressure="hPa"),
    "imperial": Units(
        temperature="F", speed="mph", precipitation="in", pressure="inHg"
    ),
}

_KM_PER_MILE = 1.609344
_MM_PER_INCH = 25.4
_HPA_PER_INHG = 33.8638866667


def unit_labels(system: UnitSystem) -> Units:
    return _LABELS[system].model_copy()


def temperature(celsius: float, system: UnitSystem) -> float:
    return round(celsius * 9 / 5 + 32 if system == "imperial" else celsius, 1)


def speed(kmh: float, system: UnitSystem) -> float:
    return round(kmh / _KM_PER_MILE if system == "imperial" else kmh, 1)


def precipitation(mm: float, system: UnitSystem) -> float:
    return round(mm / _MM_PER_INCH, 2) if system == "imperial" else round(mm, 1)


def pressure(hpa: float, system: UnitSystem) -> float:
    return round(hpa / _HPA_PER_INHG, 2) if system == "imperial" else round(hpa, 1)


def visibility(km: float, system: UnitSystem) -> float:
    """Kilometres (metric) or miles (imperial). The contract has no visibility
    unit label, so the frontend must treat it as km / mi by unit system."""
    return round(km / _KM_PER_MILE if system == "imperial" else km, 1)