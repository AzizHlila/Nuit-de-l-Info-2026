"""Map endpoints.

``GET /map`` is the single call the map page needs: every point of interest,
the explorer, the planned route and the active alerts, each read **live from the
store** (so it reflects whatever the simulator last wrote to MongoDB).

Pins share a common ``kind`` so the frontend can style them generically:

    habitat | infrastructure | helipad | robot | explorer | waypoint | alert

Moving events (storm cell, wildlife) carry their recent path in ``track`` so the
map can draw a trail instead of a frozen pin. Explorer and robot trails are *not*
included here — use ``/location/history`` and ``/robots/{id}/position`` for those.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query

from app.services import params
from app.services.store import store
from app.simulation import geo

router = APIRouter(prefix="/map", tags=["map"])

# infrastructure.type -> pin kind used by the frontend
INFRA_KIND = {
    "shelter": "habitat",
    "solar_array": "infrastructure",
    "wind_turbine": "infrastructure",
    "water_pump": "infrastructure",
    "generator": "infrastructure",
    "communication": "infrastructure",
    "sensor_mast": "infrastructure",
    "helipad": "helipad",
}

CONTACT_ROLES = ("mission_control", "air_support", "logistics")


def _pin(
    *,
    id: str,
    name: str,
    kind: str,
    lat: float,
    lon: float,
    **extra: Any,
) -> dict[str, Any]:
    """Common pin shape: every marker has id/name/kind/lat/lon."""
    pin = {"id": id, "name": name, "kind": kind, "lat": lat, "lon": lon}
    pin.update({key: value for key, value in extra.items() if value is not None})
    return pin


@router.get("", summary="All map layers, live")
def get_map() -> Any:
    settings = store.get("map") or {}

    # --- fixed points of interest, straight from the stored infrastructure
    pins = [
        _pin(
            id=item["id"],
            name=item["name"],
            kind=INFRA_KIND.get(item["type"], "infrastructure"),
            lat=item["location"]["lat"],
            lon=item["location"]["lon"],
            type=item["type"],
            status=item["status"],
            description=item["location"].get("description"),
            distance_to_camp_m=geo.distance_to_camp(
                item["location"]["lat"], item["location"]["lon"]
            ),
        )
        for item in store.get("camp/infrastructure")["items"]
    ]

    # --- robots, live position written by the engine every tick
    robots = [
        _pin(
            id=robot["id"],
            name=robot["name"],
            kind="robot",
            lat=robot["position"]["lat"],
            lon=robot["position"]["lon"],
            role=robot["role"],
            status=robot["status"],
            mode=robot["mode"],
            heading_deg=robot["position"].get("heading_deg"),
            battery_percent=robot["battery"]["level"],
            distance_to_camp_m=robot.get("distance_to_camp_m"),
            following_explorer=robot.get("following_explorer"),
            last_seen=robot.get("last_seen"),
        )
        for robot in store.get("robots")["items"]
    ]

    # --- explorer, live GPS
    location = store.get("location/current")
    explorer = _pin(
        id="explorer",
        name="Explorer",
        kind="explorer",
        lat=location["position"]["lat"],
        lon=location["position"]["lon"],
        heading_deg=location["heading_deg"],
        speed_mps=location["speed_mps"],
        accuracy_m=location["accuracy_m"],
        altitude_m=location["position"].get("altitude_m"),
        fix=location["fix"],
        satellites=location["satellites"],
        distance_to_camp_m=location["distance_to_camp_m"],
        on_route=location["on_route"],
        timestamp=location["timestamp"],
    )

    # --- planned route: polyline + waypoint pins
    route = store.get("location/route")
    waypoints = [
        _pin(
            id=waypoint["id"],
            name=waypoint["name"],
            kind="waypoint",
            lat=waypoint["lat"],
            lon=waypoint["lon"],
            reached=waypoint["reached"],
            reached_at=waypoint.get("reached_at"),
        )
        for waypoint in route.get("waypoints", [])
    ]

    # --- active alerts with their last known position and movement track
    alerts = []
    for alert in store.get("alerts")["items"]:
        if alert["status"] != "active" or not alert.get("position"):
            continue
        position = alert["position"]
        alerts.append(
            _pin(
                id=alert["id"],
                name=alert["title"],
                kind="alert",
                lat=position["lat"],
                lon=position["lon"],
                category=alert["category"],
                severity=alert["severity"],
                message=alert["message"],
                status=alert["status"],
                accuracy_m=position.get("accuracy_m"),
                description=position.get("description"),
                distance_to_camp_m=position.get("distance_to_camp_m")
                or geo.distance_to_camp(position["lat"], position["lon"]),
                triggered_at=alert["triggered_at"],
                updated_at=alert.get("updated_at"),
                # path the storm cell / animal followed; empty for static alerts
                track=[
                    {"at": point["at"], "lat": point["lat"], "lon": point["lon"]}
                    for point in alert.get("track", [])
                ],
                moving=bool(alert.get("track")),
            )
        )
    alerts.sort(key=lambda item: item["triggered_at"], reverse=True)

    min_lat, min_lon, max_lat, max_lon = geo.segment_bounds()
    return {
        "center": settings.get("center")
        or {"lat": geo.CAMP[0], "lon": geo.CAMP[1], "zoom": 13},
        "bounds": settings.get("bounds")
        or {
            "north": round(max_lat + 0.005, 6),
            "south": round(min_lat - 0.005, 6),
            "east": round(max_lon + 0.005, 6),
            "west": round(min_lon - 0.005, 6),
        },
        "tiles": settings.get("tiles")
        or {"provider": "osm", "attribution": "© OpenStreetMap contributors"},
        "layers": settings.get("layers")
        or ["habitat", "infrastructure", "robots", "explorer", "route", "alerts"],
        "counts": {
            "habitat": sum(1 for pin in pins if pin["kind"] == "habitat"),
            "infrastructure": sum(1 for pin in pins if pin["kind"] == "infrastructure"),
            "helipad": sum(1 for pin in pins if pin["kind"] == "helipad"),
            "robots": len(robots),
            "explorer": 1,
            "waypoints": len(waypoints),
            "alerts": len(alerts),
            "moving_alerts": sum(1 for alert in alerts if alert["moving"]),
        },
        "habitat": [pin for pin in pins if pin["kind"] == "habitat"],
        "infrastructure": [pin for pin in pins if pin["kind"] == "infrastructure"],
        "helipad": [pin for pin in pins if pin["kind"] == "helipad"],
        "robots": robots,
        "explorer": explorer,
        "route": {
            "id": route.get("route_id"),
            "name": route.get("name"),
            "status": route.get("status"),
            "progress_percent": route.get("progress_percent"),
            "completed_distance_m": route.get("completed_distance_m"),
            "total_distance_m": route.get("total_distance_m"),
            "polyline": [list(point) for point in geo.polyline()],
            "waypoints": waypoints,
        },
        "alerts": alerts,
        "generated_at": explorer["timestamp"],
    }


@router.get("/contacts", summary="Radio and satellite contacts")
def get_contacts(
    role: str | None = Query(None, description="Comma-separated contact roles."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    payload = store.get("contacts") or {"items": []}
    roles = params.csv_values(role, CONTACT_ROLES, "role")
    items = [item for item in payload["items"] if params.matches(item["role"], roles)]
    items, total = params.page(items, limit, offset)
    return {"items": items, "total": total, "limit": limit, "offset": offset}
