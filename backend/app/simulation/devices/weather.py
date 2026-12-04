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
from datetime import datetime, timedelta

from app.services.series import STREAMS
from app.services.timeutil import to_iso, utcnow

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

    # A storm cell has a *place*, and that place moves with the wind. The alert
    # shown on the map follows this cell, not the explorer.
    storm_lat: float = field(default=0.0)
    storm_lon: float = field(default=0.0)
    storm_radius_m: float = field(default=2500.0)
    storm_speed_mps: float = field(default=9.0)

    def __post_init__(self) -> None:
        from app.simulation import geo

        if not self.storm_lat and not self.storm_lon:
            self.storm_lat, self.storm_lon = self._upwind_point(geo.CAMP, 9000)

    # ------------------------------------------------------------- storm cell

    @staticmethod
    def _offset(lat: float, lon: float, north_m: float, east_m: float) -> tuple[float, float]:
        from app.simulation import geo

        return (
            round(lat + north_m / geo.METERS_PER_DEGREE_LAT, 6),
            round(lon + east_m / geo.meters_per_degree_lon(lat), 6),
        )

    def _upwind_point(self, origin: tuple[float, float], distance_m: float) -> tuple[float, float]:
        """Where a cell must start to blow *downwind* onto ``origin``."""
        radians = math.radians(self.wind_direction)
        # Wind blows *from* wind_direction, so the cell starts upwind.
        north = distance_m * math.cos(radians)
        east = distance_m * math.sin(radians)
        return self._offset(origin[0], origin[1], north, east)

    def advance_storm(self, elapsed_s: float) -> None:
        """Move the cell downwind; respawn upwind once it has blown past camp."""
        from app.simulation import geo

        if self.storm_intensity <= 0:
            return
        radians = math.radians((self.wind_direction + 180) % 360)
        travel = self.storm_speed_mps * elapsed_s
        self.storm_lat, self.storm_lon = self._offset(
            self.storm_lat,
            self.storm_lon,
            travel * math.cos(radians),
            travel * math.sin(radians),
        )
        if geo.distance_to_camp(self.storm_lat, self.storm_lon) > 14_000:
            # Blown past: start again upwind so the demo keeps going.
            self.storm_lat, self.storm_lon = self._upwind_point(geo.CAMP, 9000)

    def storm_position(self) -> dict:
        """Position the map should pin the storm to."""
        from app.simulation import geo

        return {
            "lat": self.storm_lat,
            "lon": self.storm_lon,
            "accuracy_m": round(self.storm_radius_m),
            "description": "storm cell center",
            "distance_to_camp_m": geo.distance_to_camp(self.storm_lat, self.storm_lon),
        }

    def storm_payload(self) -> dict:
        """The cell as the map needs it: where it is, where it is going, when it lands.

        Only the wind/dust alerts knew about the cell before, so it appeared and
        vanished with the alert. Exposing it on /environment/current means the map
        can draw it permanently and show an ETA, which is the part an operator
        actually plans around.
        """
        from app.simulation import geo

        position = self.storm_position()
        distance = position["distance_to_camp_m"]
        # The cell travels *downwind*: wind_direction is where the wind blows from.
        travel_bearing = (self.wind_direction + 180) % 360
        eta = None
        if self.storm_intensity > 0 and self.storm_speed_mps > 0:
            eta = to_iso(
                utcnow() + timedelta(seconds=max(0, distance - self.storm_radius_m) / self.storm_speed_mps)
            )

        return {
            **position,
            "active": self.storm_intensity > 0,
            "intensity": round(self.storm_intensity, 2),
            "radius_m": round(self.storm_radius_m),
            "heading_deg": round(travel_bearing, 1),
            "speed_mps": round(self.storm_speed_mps, 1),
            "wind_from_deg": round(self.wind_direction, 1),
            "eta_camp": eta,
            "overhead": self.storm_overhead,
        }

    @property
    def storm_overhead(self) -> bool:
        from app.simulation import geo

        return geo.distance_to_camp(self.storm_lat, self.storm_lon) < self.storm_radius_m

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
        from app.simulation import geo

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
            "location": {"lat": geo.CAMP[0], "lon": geo.CAMP[1], "description": "camp_center"},
            "source_device_id": "dev-ws-01",
            "condition": self.condition,
            "summary": self._summary(values),
            "overall_status": overall,
            # The storm cell's position, heading and ETA — drawn as a moving shape
            # on the map rather than waiting for the wind alert to fire.
            "storm": self.storm_payload(),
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
