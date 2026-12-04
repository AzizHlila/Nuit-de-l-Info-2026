"""Assistant robot endpoints.

Robots are also devices: ``GET /devices?type=assistant_robot`` lists them and
``GET /devices/{id}`` returns the full record. This module only keeps what is
specific to robots — the position trail and the life-saving auto-return.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter

from app.services import params, series
from app.services.errors import bad_request, conflict, not_found
from app.services.store import store
from app.services.timeutil import to_iso, utcnow
from app.simulation.engine import engine

router = APIRouter(prefix="/robots", tags=["robots"])

RESCUE_TARGETS = ("camp", "helipad")


def _load_robot(robot_id: str) -> dict[str, Any]:
    for item in store.get("robots")["items"]:
        if item["id"] == robot_id:
            return item
    raise not_found("robot", robot_id)


def _load_rescue(robot_id: str) -> dict[str, Any]:
    rescue = (store.get("robots/rescue") or {}).get(robot_id)
    if rescue is None:
        raise not_found("robot", robot_id)
    return rescue


@router.get("/{robot_id}/position", summary="Robot position history")
def get_robot_history(
    robot_id: str,
    start: params.TimeFrom = None,
    end: params.TimeTo = None,
    limit: params.Limit = 200,
    offset: params.Offset = 0,
) -> Any:
    """Track of one robot, sampled every 10 s by the simulation engine."""
    _load_robot(robot_id)
    resolved = params.resolve_range(
        start, end, default_span=timedelta(hours=1), max_span=timedelta(days=7)
    )
    samples = store.read_samples(
        "robot_location", start=resolved[0], end=resolved[1], subject=robot_id
    )
    return series.flat_payload(
        samples, start=resolved[0], end=resolved[1], limit=limit, offset=offset
    )


@router.get("/{robot_id}/rescue", summary="Auto-return state")
def get_rescue(robot_id: str) -> Any:
    _load_robot(robot_id)
    return _load_rescue(robot_id)


@router.post("/{robot_id}/rescue", status_code=202, summary="Order auto-return")
def order_rescue(robot_id: str, body: dict[str, Any]) -> Any:
    robot = _load_robot(robot_id)
    rescue = _load_rescue(robot_id)

    target = body.get("target")
    if target not in RESCUE_TARGETS:
        raise bad_request(
            f"Field 'target' must be one of: {', '.join(RESCUE_TARGETS)}.",
            {"allowed": list(RESCUE_TARGETS)},
        )
    reason = body.get("reason")
    if reason is not None and (not isinstance(reason, str) or len(reason) > 2000):
        raise bad_request("Field 'reason' must be a string of at most 2000 characters.")

    if not rescue["available"]:
        raise conflict(rescue["summary"], {"robot_id": robot_id})
    if rescue["state"] in ("requested", "returning"):
        raise conflict(
            f"Rescue is already in progress (state: {rescue['state']}).",
            {"robot_id": robot_id, "state": rescue["state"]},
        )
    if "explorer_return" not in robot["capabilities"]:
        raise conflict(f"Robot '{robot_id}' has no transport capacity.", {"robot_id": robot_id})

    estimated_seconds = 1420 - int(robot["battery"]["level"] * 4)
    now = utcnow()
    rescue.update(
        {
            "armed": True,
            "state": "requested",
            "target": target,
            "eta": to_iso(now + timedelta(seconds=max(estimated_seconds, 300))),
            "distance_to_target_m": 2840 if target == "helipad" else 2870,
            "last_ordered_at": to_iso(now),
            "summary": f"Return to {target} requested."
            + (f" Reason: {reason}" if reason else ""),
        }
    )

    rescues = store.get("robots/rescue") or {}
    rescues[robot_id] = rescue
    store.set("robots/rescue", rescues)

    robots = store.get("robots")
    for item in robots["items"]:
        if item["id"] == robot_id:
            item["mode"] = "returning"
    store.set("robots", robots)

    # Hand the order to the simulator so the mule physically moves back and emits
    # the corresponding alert and HQ report.
    if robot_id == "dev-robot-01":
        engine.order_rescue(target)

    return rescue
