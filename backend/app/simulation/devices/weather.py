"""Weather station simulator.

Models a hot desert day: temperature rises to a mid-afternoon peak then falls
during the night, humidity moves inversely, and wind follows a smooth random walk
with occasional gusts. Every value is clamped to a plausible range so a long demo
never drifts into nonsense.
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from datetime import datetime

from app.services.series import STREAMS
from app.services.timeutil import to_iso

PEAK_HOUR = 14  # local solar noon, roughly


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


SUNRISE_HOUR = 6.0
SUNSET_HOUR = 19.0


def diurnal(now: datetime) -> float:
    """0 at night, 1 at the mid-afternoon peak."""
    hour = now.hour + now.minute / 60 + now.second / 3600
    return (math.cos((hour - PEAK_HOUR) / 24 * 2 * math.pi) + 1) / 2


def sun_elevation(now: datetime) -> float:
    """0 at night, positive between sunrise and sunset, peaking at PEAK_HOUR.

    Used for solar production: a panel must not produce at 02:00.
    """
    hour = now.hour + now.minute / 60 + now.second / 3600
    if hour < SUNRISE_HOUR or hour > SUNSET_HOUR:
        return 0.0
    # Half-sine arch between sunrise and sunset.
    return math.sin(math.pi * (hour - SUNRISE_HOUR) / (SUNSET_HOUR - SUNRISE_HOUR))


def metric_status(metric: str, value: float) -> str:
    rules = {
        "air_temperature": (38, None),
        "feels_like": (40, None),
        "humidity": (None, 15),
        "pressure": (None, None),
        "wind_speed": (17, None),
        "wind_gust": (22, None),
        "wind_direction": (None, None),
        "uv_index": (8, None),
        "dust_concentration": (150, None),
        "solar_irradiance": (None, None),
    }
    high, low = rules.get(metric, (None, None))
    if metric == "uv_index" and value >= 11:
        return "critical_high"
    if high is not None and value >= high:
        return "high"
    if low is not None and value <= low:
        return "low"
    return "normal"


@dataclass
class WeatherSimulator:
    condition: str = "sunny_dusty"
    wind_speed: float = field(default=14.0)
    wind_direction: float = field(default=205.0)
    dust: float = field(default=180.0)
    pressure: float = field(default=1009.3)
    storm_intensity: float = 0.0  # 0..1, driven by the scenario
    heat_offset: float = 0.0  # °C added by the scenario

    def sample(self, now: datetime) -> dict[str, float]:
        # Night floor 16 °C, mid-afternoon peak ~44 °C, plus scenario offset.
        temperature = 16 + 28 * diurnal(now) + self.heat_offset

        baseline = 14.0 + 14 * self.storm_intensity
        self.wind_speed = _clamp(
            self.wind_speed + random.gauss(0, 0.6) + (baseline - self.wind_speed) * 0.2,
            2,
            36,
        )
        self.wind_direction = (self.wind_direction + random.gauss(0, 4)) % 360

        humidity = _clamp(
            30 - 20 * diurnal(now) - 7 * self.storm_intensity + random.gauss(0, 1),
            5,
            45,
        )
        self.dust = _clamp(
            self.dust
            + random.gauss(0, 12)
            + (180 + 320 * self.storm_intensity - self.dust) * 0.1,
            20,
            1800,
        )
        self.pressure = _clamp(self.pressure + random.gauss(0, 0.2), 995, 1025)

        sun = sun_elevation(now)
        uv = _clamp(13 * sun + random.gauss(0, 0.2), 0, 13)
        irradiance = _clamp(1050 * sun * (1 - 0.6 * self.storm_intensity), 0, 1100)
        gust = self.wind_speed * _clamp(1.3 + random.gauss(0, 0.06), 1.15, 1.6)

        return {
            "air_temperature": round(temperature, 1),
            "feels_like": round(temperature + 2.6 + 0.9 * (humidity < 15), 1),
            "humidity": round(humidity, 1),
            "pressure": round(self.pressure, 1),
            "wind_speed": round(self.wind_speed, 1),
            "wind_gust": round(gust, 1),
            "wind_direction": round(self.wind_direction),
            "uv_index": round(uv, 1),
            "dust_concentration": round(self.dust),
            "solar_irradiance": round(irradiance),
        }

    def current_payload(self, now: datetime, values: dict[str, float]) -> dict:
        """Rebuilt every tick, same shape as GET /environment/current."""
        stamp = to_iso(now)
        statuses = {metric: metric_status(metric, value) for metric, value in values.items()}
        if values["wind_gust"] >= 32 or values["uv_index"] >= 11:
            overall = "critical"
        elif any(status in ("high", "low") for status in statuses.values()):
            overall = "warning"
        else:
            overall = "nominal"

        return {
            "timestamp": stamp,
            "location": {"lat": -24.4798, "lon": 15.2281, "description": "camp_center"},
            "source_device_id": "dev-ws-01",
            "condition": self.condition,
            "summary": self._summary(values),
            "overall_status": overall,
            "measurements": [
                {
                    "metric": metric,
                    "value": value,
                    "unit": STREAMS["environment"][metric],
                    "timestamp": stamp,
                    "quality": "ok",
                    "status": statuses[metric],
                }
                for metric, value in values.items()
            ],
        }

    def _summary(self, values: dict[str, float]) -> str:
        if self.storm_intensity >= 0.6:
            return "Dust storm, visibility dropping, seek shelter"
        if values["air_temperature"] >= 40:
            return "Extreme heat, high UV and strong wind"
        if values["wind_speed"] >= 17:
            return "Hot and dry, strong crosswind"
        return "Hot and dry, moderate wind"
