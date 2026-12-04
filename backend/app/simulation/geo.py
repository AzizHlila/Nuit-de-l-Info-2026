"""Geography of the simulated expedition — Namib desert, Namibia.

Every coordinate produced by the simulator, and every coordinate seeded in
``app/mock/v1``, derives from these anchors. Changing the expedition location
means changing this file **and** re-running ``scripts/shift_geo.py`` on the mocks.
"""

from __future__ import annotations

from dataclasses import dataclass

# Base camp. This is the reference point of the whole demo.
CAMP = (-24.727390, 15.342391)

# Helipad, 1.48 km from camp.
HELIPAD = (-24.732080, 15.338880)

# Ridge waypoint, the furthest point of the day-4 traverse.
RIDGE = (-24.742090, 15.368191)

# Order of the route as the explorer walks it. The simulator interpolates along
# this polyline, so the GPS track always matches GET /location/route.
WAYPOINTS: list[tuple[str, float, float]] = [
    ("wp-01", *CAMP),
    ("wp-02", -24.733690, 15.355191),
    ("wp-03", -24.738790, 15.364091),
    ("wp-04", *RIDGE),
    ("wp-05", *CAMP),
]

# Nominal walking speed along the route, m/s.
WALK_SPEED_MPS = 1.2

METERS_PER_DEGREE_LAT = 111_320.0


def meters_per_degree_lon(lat: float) -> float:
    import math

    return 111_320.0 * math.cos(math.radians(lat))


@dataclass(frozen=True)
class Segment:
    start: tuple[float, float]
    end: tuple[float, float]
    length_m: float


def _distance(a: tuple[float, float], b: tuple[float, float]) -> float:
    import math

    d_lat = (b[0] - a[0]) * METERS_PER_DEGREE_LAT
    d_lon = (b[1] - a[1]) * meters_per_degree_lon(a[0])
    return math.hypot(d_lat, d_lon)


SEGMENTS: list[Segment] = [
    Segment(WAYPOINTS[i][1:], WAYPOINTS[i + 1][1:], _distance(WAYPOINTS[i][1:], WAYPOINTS[i + 1][1:]))
    for i in range(len(WAYPOINTS) - 1)
]

TOTAL_DISTANCE_M = sum(segment.length_m for segment in SEGMENTS)


def polyline() -> list[list[float]]:
    """The planned route as ``[[lon, lat], ...]`` (GeoJSON axis order)."""
    return [[round(lon, 6), round(lat, 6)] for _, lat, lon in WAYPOINTS]


def segment_bounds() -> tuple[float, float, float, float]:
    """(min_lat, min_lon, max_lat, max_lon) covering the route."""
    lats = [lat for _, lat, _ in WAYPOINTS]
    lons = [lon for _, _, lon in WAYPOINTS]
    return min(lats), min(lons), max(lats), max(lons)


def point_at(distance_m: float) -> tuple[float, float]:
    """Coordinates at ``distance_m`` along the route, clamped to both ends."""
    remaining = max(0.0, min(distance_m, TOTAL_DISTANCE_M))
    for segment in SEGMENTS:
        if remaining <= segment.length_m or segment is SEGMENTS[-1]:
            ratio = remaining / segment.length_m if segment.length_m else 0.0
            lat = segment.start[0] + (segment.end[0] - segment.start[0]) * ratio
            lon = segment.start[1] + (segment.end[1] - segment.start[1]) * ratio
            return round(lat, 6), round(lon, 6)
        remaining -= segment.length_m
    return SEGMENTS[-1].end


def heading_at(distance_m: float) -> float:
    """Bearing in degrees towards the next waypoint."""
    import math

    remaining = max(0.0, min(distance_m, TOTAL_DISTANCE_M))
    for segment in SEGMENTS:
        if remaining <= segment.length_m:
            d_lat = (segment.end[0] - segment.start[0]) * METERS_PER_DEGREE_LAT
            d_lon = (segment.end[1] - segment.start[1]) * meters_per_degree_lon(segment.start[0])
            return round((math.degrees(math.atan2(d_lon, d_lat)) + 360) % 360, 1)
        remaining -= segment.length_m
    return 0.0


def distance_to_camp(lat: float, lon: float) -> float:
    return round(_distance((lat, lon), CAMP))
