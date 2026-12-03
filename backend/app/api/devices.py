"""Device endpoints: list, detail, status and telemetry."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Query

from app.services import params
from app.services.errors import bad_request, not_found
from app.services.history import shape_history
from app.services.store import store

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
INTERVALS = ("1m", "5m", "15m", "1h", "auto")

# Fields only exposed on the detail endpoint.
DETAIL_ONLY = ("capabilities", "metrics", "notes")


def _load_device(device_id: str) -> dict[str, Any]:
    listing = store.get("devices")
    for item in listing["items"]:
        if item["id"] == device_id:
            return item
    raise not_found("device", device_id)


@router.get("", summary="List devices")
def list_devices(
    type: str | None = Query(None, description="Comma-separated device types."),
    status: str | None = Query(None, description="Comma-separated device statuses."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    types = params.csv_values(type, DEVICE_TYPES, "type")
    statuses = params.csv_values(status, DEVICE_STATUSES, "status")

    payload = store.get("devices")
    items = [
        {key: value for key, value in item.items() if key not in DETAIL_ONLY}
        for item in payload["items"]
        if params.matches(item["type"], types) and params.matches(item["status"], statuses)
    ]
    payload["items"], payload["total"] = params.page(items, limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload


@router.get("/{device_id}", summary="Device details")
def get_device(device_id: str) -> Any:
    return _load_device(device_id)


@router.get("/{device_id}/status", summary="Device connection and health status")
def get_device_status(device_id: str) -> Any:
    _load_device(device_id)
    status = store.get(f"devices/{device_id}.status")
    if status is None:
        raise not_found("device status", device_id)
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
