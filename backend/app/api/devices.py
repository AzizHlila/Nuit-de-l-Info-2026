"""Device endpoints: list, status and telemetry.

This is the single technical inventory: assistant robots, camp systems, sensors
and wearables. Robot-specific data (role, mode, cargo) is merged into the list so
the frontend has one device screen rather than two.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Query

from app.services import params, series
from app.services.errors import bad_request, not_found
from app.services.history import shape_history
from app.services.store import store

# Fields merged from the robot record into the matching device.
ROBOT_FIELDS = (
    "role",
    "mode",
    "following_explorer",
    "distance_to_explorer_m",
    "cargo",
    "distance_to_camp_m",
)

router = APIRouter(prefix="/devices", tags=["devices"])

DEVICE_TYPES = (
    "weather_station",
    "health_monitor",
    "gps_tracker",
    "assistant_robot",
    "camp_system",
    "equipment",
)
DEVICE_STATUSES = ("online", "degraded", "offline", "maintenance")
INTERVALS = ("1m", "5m", "15m", "1h", "1d", "auto")

# Fields only exposed on the detail endpoint.
DETAIL_ONLY = ("capabilities", "metrics", "notes")

# Devices whose telemetry is produced by the simulation engine.
DEVICE_STREAMS = {
    "dev-ws-01": "environment",
    "dev-hm-01": "health",
    "dev-gps-01": "location",
}


def _robots_by_id() -> dict[str, dict[str, Any]]:
    return {robot["id"]: robot for robot in (store.get("robots") or {"items": []})["items"]}


def _merge_robot_fields(device: dict[str, Any], robots: dict[str, dict]) -> dict[str, Any]:
    """Assistant robots keep their role/mode/cargo in the robot record."""
    robot = robots.get(device["id"])
    if not robot:
        return device
    merged = dict(device)
    for field in ROBOT_FIELDS:
        if field in robot:
            merged[field] = robot[field]
    merged["position"] = robot.get("position")
    return merged


def _load_device(device_id: str) -> dict[str, Any]:
    for item in store.get("devices")["items"]:
        if item["id"] == device_id:
            return _merge_robot_fields(item, _robots_by_id())
    raise not_found("device", device_id)


@router.get("", summary="List devices, robots included")
def list_devices(
    type: str | None = Query(None, description="Comma-separated device types."),
    status: str | None = Query(None, description="Comma-separated device statuses."),
    role: str | None = Query(None, description="Comma-separated robot roles (assistant_robot only)."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    types = params.csv_values(type, DEVICE_TYPES, "type")
    statuses = params.csv_values(status, DEVICE_STATUSES, "status")
    roles = params.csv_values(role, ("transport_mule", "patrol", "recon_drone"), "role")

    robots = _robots_by_id()
    payload = store.get("devices")
    items = [
        _merge_robot_fields(
            {key: value for key, value in item.items() if key not in DETAIL_ONLY},
            robots,
        )
        for item in payload["items"]
        if params.matches(item["type"], types) and params.matches(item["status"], statuses)
    ]
    if roles is not None:
        items = [item for item in items if params.matches(item.get("role"), roles)]
    payload["items"], payload["total"] = params.page(items, limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload


@router.get("/{device_id}/status", summary="Device connection and health status")
def get_device_status(device_id: str) -> Any:
    device = _load_device(device_id)
    status = store.get(f"devices/{device_id}.status")
    if status is None:
        # Robots and recently added devices have no status document yet: derive it
        # from the record rather than 404 on a device the list just returned.
        return {
            "device_id": device["id"],
            "status": device["status"],
            "connection": device.get("connection", "unknown"),
            "battery": device.get("battery"),
            "signal_strength_dbm": None,
            "uptime_seconds": None,
            "last_seen": device.get("last_seen"),
            "issues": device.get("issues", []),
        }
    return status


@router.get("/{device_id}/telemetry", summary="Raw device telemetry")
def get_device_telemetry(
    device_id: str,
    metrics: str | None = Query(None, description="Comma-separated metric names."),
    start: params.TimeFrom = None,
    end: params.TimeTo = None,
    interval: str = Query("auto", description="Downsampling interval."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    device = _load_device(device_id)
    if interval not in INTERVALS:
        raise bad_request(
            f"Query parameter 'interval' must be one of: {', '.join(INTERVALS)}.",
            {"loc": ["query", "interval"]},
        )
    resolved = params.resolve_range(
        start, end, default_span=timedelta(hours=1), max_span=timedelta(days=7)
    )

    # Devices backed by a live simulator stream serve real samples; hardware without
    # one (camp systems, the robot) falls back to the seeded demo telemetry.
    stream = DEVICE_STREAMS.get(device_id)
    if stream:
        samples = store.read_samples(stream, start=resolved[0], end=resolved[1])
        if samples:
            payload = series.columnar_payload(
                samples,
                stream=stream,
                start=resolved[0],
                end=resolved[1],
                metrics=series.validate_metrics(stream, metrics),
                limit=limit,
                offset=offset,
                interval=interval,
            )
            payload["device_id"] = device["id"]
            return payload

    payload = store.get(f"devices/{device_id}.telemetry") or {
        "device_id": device_id,
        "interval": interval,
        "metrics": list(device["metrics"]),
        "units": {},
        "items": [],
    }
    payload["metrics"] = payload.get("metrics") or list(payload["units"])
    payload["device_id"] = device["id"]
    return shape_history(
        payload,
        start=resolved[0],
        end=resolved[1],
        metrics=metrics,
        interval=interval,
        limit=limit,
        offset=offset,
    )
