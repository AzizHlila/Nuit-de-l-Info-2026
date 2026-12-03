"""GPS tracker simulator.

The explorer walks the planned route from ``app/simulation/geo.py``. Position is
integrated from the nominal walking speed (scaled by the simulation speed), so the
track is continuous and always lies on the polyline published by
``GET /location/route``.

The engine writes a location sample every 10 s, which is what feeds
``GET /location/history``.
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from datetime import datetime

from app.services.timeutil import to_iso
from app.simulation import geo


@dataclass
class GpsSimulator:
    distance_m: float = field(default=0.0)
    direction: int = 1  # +1 outbound, -1 on the way back
    speed_mps: float = field(default=geo.WALK_SPEED_MPS)
    satellites: int = field(default=9)
    stuck: bool = False  # storm scenario can pin the explorer in place
    lat: float = field(default=geo.CAMP[0])
    lon: float = field(default=geo.CAMP[1])

    def advance(self, elapsed_s: float) -> None:
        """Integrate the position along the route for ``elapsed_s`` seconds."""
        if not self.stuck:
            self.distance_m += self.direction * self.speed_mps * elapsed_s

            # Bounce at both ends so the demo keeps producing movement forever.
            if self.distance_m >= geo.TOTAL_DISTANCE_M:
                self.distance_m = geo.TOTAL_DISTANCE_M
                self.direction = -1
            elif self.distance_m <= 0:
                self.distance_m = 0.0
                self.direction = 1

        self.lat, self.lon = geo.point_at(self.distance_m)

        if self.satellites < 5:
            self.satellites = 5
        self.satellites = max(4, min(12, self.satellites + random.choice((-1, 0, 0, 0, 1))))
        self.speed_mps = max(0.0, geo.WALK_SPEED_MPS * (0.85 + random.gauss(0, 0.06)))

    @property
    def heading(self) -> float:
        bearing = geo.heading_at(self.distance_m)
        return bearing if self.direction > 0 else (bearing + 180) % 360

    def sample(self, now: datetime) -> dict[str, float]:
        return {
            "lat": round(self.lat + random.gauss(0, 0.000004), 6),
            "lon": round(self.lon + random.gauss(0, 0.000004), 6),
            "altitude_m": round(607.5 + 5.4 * math.sin(self.distance_m / 900) + random.gauss(0, 0.15), 1),
            "speed_mps": round(self.speed_mps, 2),
            "heading_deg": round(self.heading, 1),
            "satellites": self.satellites,
            "distance_to_camp_m": geo.distance_to_camp(self.lat, self.lon),
        }

    def current_payload(self, now: datetime, values: dict[str, float]) -> dict:
        stamp = to_iso(now)
        bearing_to_camp = (
            math.degrees(
                math.atan2(
                    (geo.CAMP[1] - values["lon"]) * geo.meters_per_degree_lon(values["lat"]),
                    (geo.CAMP[0] - values["lat"]) * geo.METERS_PER_DEGREE_LAT,
                )
            )
            + 360
        ) % 360

        return {
            "timestamp": stamp,
            "source_device_id": "dev-gps-01",
            "position": {
                "lat": values["lat"],
                "lon": values["lon"],
                "altitude_m": values["altitude_m"],
            },
            "accuracy_m": round(3.0 + random.uniform(0, 2.5), 1),
            "heading_deg": values["heading_deg"],
            "speed_mps": values["speed_mps"],
            "fix": "3d" if values["satellites"] >= 6 else "2d",
            "satellites": values["satellites"],
            "distance_to_camp_m": values["distance_to_camp_m"],
            "bearing_to_camp_deg": round(bearing_to_camp, 1),
            "on_route": True,
            "off_route_distance_m": 0,
        }
