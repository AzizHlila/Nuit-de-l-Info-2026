"""Forecast simulator.

Rather than serving a frozen 24 h file, the forecast is rebuilt every call from
the *current* weather state and the active scenario:

* temperature follows the same diurnal curve the weather simulator uses,
* wind relaxes towards the scenario baseline and decays as the storm passes,
* dust follows the storm intensity and the distance of the cell,
* humidity is derived from temperature and dust.

That means switching to `storm` immediately produces a stormy forecast, and a
rising heat offset shows up in the outlook — which is what makes the demo
coherent instead of two unrelated datasets.
"""

from __future__ import annotations

from datetime import datetime, timedelta

from app.services.timeutil import to_iso
from app.simulation import geo
from app.simulation.devices.weather import diurnal, sun_elevation

HOURS = 24


def _condition(sun: float, storm: float, wind: float) -> str:
    if storm >= 0.6:
        return "dust_storm" if sun > 0.05 else "sandstorm"
    if sun <= 0.02:
        return "night_clear"
    if storm >= 0.25:
        return "sunny_dusty"
    return "sunny"


def build_forecast(
    now: datetime,
    *,
    heat_offset: float,
    storm_intensity: float,
    wind_speed: float,
    dust: float,
    hours: int = HOURS,
) -> dict:
    """Generate hourly points from the live weather state."""
    # The cell keeps travelling, so the storm eases off with distance.
    distance_km = geo.distance_to_camp(
        geo.CAMP[0] + 0.08 * storm_intensity, geo.CAMP[1] - 0.03 * storm_intensity
    ) / 1000
    decay = max(0.0, storm_intensity - distance_km / 40)

    items = []
    for hour in range(hours):
        moment = (now + timedelta(hours=hour + 1)).replace(minute=0, second=0, microsecond=0)
        sun = sun_elevation(moment)
        storm = max(0.0, min(1.0, decay * (1 - hour / max(hours, 1)) + 0.1 * storm_intensity))

        temperature = 16 + 28 * diurnal(moment) + heat_offset - 4 * storm
        humidity = max(5.0, min(45.0, 30 - 20 * diurnal(moment) - 7 * storm))
        wind = max(2.0, wind_speed * (0.8 + 0.5 * storm))

        items.append(
            {
                "timestamp": to_iso(moment),
                "condition": _condition(sun, storm, wind),
                "air_temperature": round(temperature, 1),
                "humidity": round(humidity, 1),
                "wind_speed": round(wind, 1),
                "wind_gust": round(wind * 1.35, 1),
                "dust_concentration": round(max(dust * 0.6, 80 + 900 * storm)),
                "uv_index": round(13 * sun, 1),
            }
        )

    return {
        "generated_at": to_iso(now),
        "hours": hours,
        "source": "simulation",
        "confidence": "medium" if decay < 0.3 else "low",
        "basis": {
            "heat_offset_c": heat_offset,
            "storm_intensity": storm_intensity,
            "wind_speed_mps": round(wind_speed, 1),
        },
        "items": items,
        "total": hours,
        "limit": hours,
        "offset": 0,
    }
