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


from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Query

from app.services import params
from app.services.store import store
from app.services.timeutil import utcnow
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
    equipment = _equipment_pins()
    contacts = _contact_pins()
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
        or [
            "habitat",
            "infrastructure",
            "robots",
            "explorer",
            "route",
            "alerts",
            "storm",
            "equipment",
            "contacts",
            "rings",
        ],
        "counts": {
            "habitat": sum(1 for pin in pins if pin["kind"] == "habitat"),
            "infrastructure": sum(1 for pin in pins if pin["kind"] == "infrastructure"),
            "helipad": sum(1 for pin in pins if pin["kind"] == "helipad"),
            "robots": len(robots),
            "explorer": 1,
            "waypoints": len(waypoints),
            "alerts": len(alerts),
            "moving_alerts": sum(1 for alert in alerts if alert["moving"]),
            "equipment": len(equipment),
            "contacts": len(contacts),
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
            "current_leg_index": route.get("current_leg_index"),
            "polyline": [list(point) for point in geo.polyline()],
            "waypoints": waypoints,
            # The legs carry the per-leg status (completed / active / planned), so
            # the map can colour the polyline by real progress instead of drawing
            # one dashed line. Each leg's polyline is its start and its waypoints.
            "legs": _route_legs(route),
        },
        "alerts": alerts,
        # Everything below is live weather/asset/logistics context for the layers
        # that are not point-of-interest pins.
        "camp": _camp_pin(),
        "storm": _storm_payload(),
        "equipment": equipment,
        "contacts": contacts,
        "rings": _distance_rings(),
        # Where the robots have actually been, so the map can show the mule's
        # follow path and the patrol's circuit instead of a single live dot.
        "robot_trails": _robot_trails(),
        "generated_at": explorer["timestamp"],
    }


def _robot_trails() -> list[dict[str, Any]]:
    """The last hour of each robot's position samples, as [[lat, lon], ...] trails."""
    now = utcnow()
    trails = []
    for robot in store.get("robots")["items"]:
        samples = store.read_samples(
            "robot_location",
            start=now - timedelta(hours=1),
            end=now,
            subject=robot["id"],
            limit=60,
        )
        points = [
            [sample["values"]["lat"], sample["values"]["lon"]]
            for sample in samples
            if "lat" in sample["values"] and "lon" in sample["values"]
        ]
        trails.append({"id": robot["id"], "role": robot.get("role"), "points": points})
    return trails


def _route_legs(route: dict[str, Any]) -> list[dict[str, Any]]:
    """Flatten the route legs into drawable polylines, keeping their status.

    A leg runs from the previous leg's last waypoint (or camp) to its own. The
    geometry is the stored waypoint list, which is what the engine interpolates
    along, so the coloured legs line up exactly with the GPS track.
    """
    legs = sorted(route.get("legs", []), key=lambda leg: leg.get("index", 0))
    if not legs:
        return []

    drawn = []
    start = [geo.CAMP[1], geo.CAMP[0]]
    for leg in legs:
        points = [start]
        for waypoint in leg.get("waypoints", []):
            points.append([waypoint["lon"], waypoint["lat"]])
        drawn.append(
            {
                "index": leg.get("index"),
                "name": leg.get("name"),
                "status": leg.get("status"),
                "polyline": points,
            }
        )
        start = points[-1]
    return drawn


def _camp_pin() -> dict[str, Any]:
    """The camp itself: the reference point every distance on the map is from."""
    return {
        "name": "Camp Alpha",
        "lat": geo.CAMP[0],
        "lon": geo.CAMP[1],
        "radius_m": 60,
        "description": "Base camp reference point",
    }


def _storm_payload() -> dict[str, Any] | None:
    """The storm cell from the weather simulator, if the engine has written one."""
    environment = store.get("environment/current") or {}
    storm = environment.get("storm")
    return storm or None


def _equipment_pins() -> list[dict[str, Any]]:
    """Camp equipment that has a place on the map.

    `/camp/equipment` does not carry coordinates (gear is stored by assignment,
    not by position), so each item is pinned to the node it belongs to: the
    explorer's kit rides with the explorer, camp kit sits on the camp. That keeps
    the pins honest instead of inventing coordinates for a stove.
    """
    equipment = store.get("camp/equipment") or {"items": []}
    location = store.get("location/current") or {}
    explorer_position = location.get("position") or {}

    items = []
    for item in equipment["items"]:
        assigned = item.get("assigned_to")
        if assigned == "explorer" and explorer_position:
            lat, lon = explorer_position["lat"], explorer_position["lon"]
            anchor = "explorer"
        else:
            lat, lon = geo.CAMP[0], geo.CAMP[1]
            anchor = "camp"

        items.append(
            _pin(
                id=item["id"],
                name=item["name"],
                kind="equipment",
                lat=lat,
                lon=lon,
                category=item.get("category"),
                status=item.get("status"),
                assigned_to=assigned,
                anchor=anchor,
                battery_percent=(item.get("battery") or {}).get("level"),
                quantity=item.get("quantity"),
                last_checked=item.get("last_checked"),
            )
        )
    return items


def _contact_pins() -> list[dict[str, Any]]:
    """Radio/satellite contacts with a position, plus their distance from camp.

    HQ and the medevac helicopter are far outside the map viewport; the frontend
    draws them as edge indicators, so the distance and bearing are what matter.
    """
    contacts = store.get("contacts") or {"items": []}
    pins = []
    for contact in contacts["items"]:
        position = contact.get("position") or {}
        lat, lon = position.get("lat"), position.get("lon")
        if lat is None or lon is None:
            continue
        pins.append(
            _pin(
                id=contact["id"],
                name=contact["name"],
                kind="contact",
                lat=lat,
                lon=lon,
                role=contact.get("role"),
                organisation=contact.get("organisation"),
                channel=contact.get("channel"),
                frequency=contact.get("frequency"),
                status=contact.get("status"),
                description=position.get("description"),
                last_contact_at=contact.get("last_contact_at"),
                altitude_m=position.get("altitude_m"),
                distance_to_camp_m=geo.distance_to_camp(lat, lon),
            )
        )
    return pins


def _distance_rings() -> list[dict[str, Any]]:
    """Concentric distance rings around camp, so the map doubles as a range finder."""
    return [{"radius_m": radius} for radius in (500, 1000, 2000, 5000)]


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
