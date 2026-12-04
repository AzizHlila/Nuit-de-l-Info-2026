"""Assistant robots simulator: the transport mule and the perimeter patrol.

The mule follows the explorer at a short distance and can be ordered back to camp
or the helipad (``rescue``). The patrol circles the camp and periodically detects
wildlife — snakes in particular, as in the subject.
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from datetime import datetime

from app.services.timeutil import to_iso
from app.simulation import geo


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def _offset(lat: float, lon: float, north_m: float, east_m: float) -> tuple[float, float]:
    return (
        round(lat + north_m / geo.METERS_PER_DEGREE_LAT, 6),
        round(lon + east_m / geo.meters_per_degree_lon(lat), 6),
    )


@dataclass
class MuleSimulator:
    battery: float = field(default=86.0)
    motor_temperature: float = field(default=48.0)
    cargo_kg: float = field(default=18.4)
    distance_to_explorer_m: float = field(default=14.0)
    mode: str = "follow"  # follow | returning | manual | idle
    north_m: float = field(default=6.0)
    east_m: float = field(default=-11.0)
    rescue_target: str | None = None
    return_progress_m: float = field(default=0.0)
    lat: float = field(default=geo.CAMP[0])
    lon: float = field(default=geo.CAMP[1])

    def follow(self, explorer_lat: float, explorer_lon: float, elapsed_s: float) -> None:
        """Keep station behind the explorer, draining the battery."""
        if self.mode == "returning":
            self._return_step(explorer_lat, explorer_lon, elapsed_s)
            return

        target_north = 6.0 + random.gauss(0, 0.8)
        target_east = -11.0 + random.gauss(0, 0.8)
        self.north_m += (target_north - self.north_m) * 0.3
        self.east_m += (target_east - self.east_m) * 0.3
        self.lat, self.lon = _offset(explorer_lat, explorer_lon, self.north_m, self.east_m)
        self.distance_to_explorer_m = round(math.hypot(self.north_m, self.east_m), 1)

        drain = 0.004 + 0.002 * (self.cargo_kg / 20)
        self.battery = _clamp(self.battery - drain * elapsed_s, 0, 100)
        self.motor_temperature = _clamp(
            self.motor_temperature + random.gauss(0, 0.25) + (58 - self.motor_temperature) * 0.05,
            35,
            95,
        )

    def order_return(self, target: str) -> None:
        self.mode = "returning"
        self.rescue_target = target
        self.return_progress_m = 0.0

    def _return_step(self, explorer_lat: float, explorer_lon: float, elapsed_s: float) -> None:
        target = geo.HELIPAD if self.rescue_target == "helipad" else geo.CAMP
        total = math.hypot(
            (target[0] - explorer_lat) * geo.METERS_PER_DEGREE_LAT,
            (target[1] - explorer_lon) * geo.meters_per_degree_lon(explorer_lat),
        )
        self.return_progress_m = min(total, self.return_progress_m + 4.0 * elapsed_s)
        ratio = self.return_progress_m / total if total else 1.0
        self.lat = round(explorer_lat + (target[0] - explorer_lat) * ratio, 6)
        self.lon = round(explorer_lon + (target[1] - explorer_lon) * ratio, 6)
        self.distance_to_explorer_m = round(max(0.0, total - self.return_progress_m), 1)
        self.battery = _clamp(self.battery - 0.02 * elapsed_s, 0, 100)
        if self.return_progress_m >= total:
            self.mode = "idle"
            self.rescue_target = None

    def sample(self, now: datetime) -> dict[str, float]:
        return {
            "battery_percent": round(self.battery, 1),
            "motor_temperature": round(self.motor_temperature, 1),
            "cargo_weight_kg": round(self.cargo_kg, 1),
            "distance_to_explorer_m": round(self.distance_to_explorer_m, 1),
        }


@dataclass
class PatrolSimulator:
    battery: float = field(default=72.0)
    angle_deg: float = field(default=30.0)
    radius_m: float = field(default=66.0)
    sightings: int = field(default=0)
    last_sighting: dict | None = None
    lat: float = field(default=geo.CAMP[0])
    lon: float = field(default=geo.CAMP[1])

    def patrol(self, elapsed_s: float) -> None:
        # One full turn of the camp every ~6 minutes.
        self.angle_deg = (self.angle_deg + elapsed_s * 1.0) % 360
        radians = math.radians(self.angle_deg)
        self.lat, self.lon = _offset(
            geo.CAMP[0],
            geo.CAMP[1],
            self.radius_m * math.cos(radians),
            self.radius_m * math.sin(radians),
        )
        self.battery = _clamp(self.battery - 0.01 * elapsed_s, 0, 100)

    def maybe_detect(self, threshold: float, species: str | None = None) -> dict | None:
        """Return a sighting when the scenario asks for one.

        ``species`` forces a particular animal (the snake-detection scenario);
        otherwise the usual desert mix is drawn.
        """
        if threshold <= 0 or random.random() > threshold:
            return None
        if species is None:
            species = random.choice(("snake", "snake", "scorpion", "jackal"))
        distance = round(random.uniform(20, 120))
        self.sightings += 1
        self.last_sighting = {
            "species": species,
            "lat": self.lat,
            "lon": self.lon,
            "distance_m": distance,
            "bearing_deg": round(random.uniform(0, 360)),
            "detected_at": to_iso(datetime.now().astimezone()),
        }
        return self.last_sighting

    def sample(self, now: datetime) -> dict[str, float]:
        return {
            "battery_percent": round(self.battery, 1),
            "motor_temperature": 40.0,
            "cargo_weight_kg": 0.0,
            "distance_to_explorer_m": round(
                math.hypot(
                    (self.lat - geo.CAMP[0]) * geo.METERS_PER_DEGREE_LAT,
                    (self.lon - geo.CAMP[1]) * geo.meters_per_degree_lon(self.lat),
                ),
                1,
            ),
        }
