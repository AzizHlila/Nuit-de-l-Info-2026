"""Alert endpoints: list, active shortcut, detail and acknowledgement."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query

from app.services import params
from app.services.errors import bad_request, conflict, not_found
from app.services.store import store
from app.services.timeutil import to_iso, utcnow

router = APIRouter(prefix="/alerts", tags=["alerts"])

SEVERITIES = ("info", "warning", "critical")
STATUSES = ("active", "acknowledged", "resolved")
CATEGORIES = (
    "environment",
    "health",
    "location",
    "device",
    "camp",
    "mission",
    "wildlife",
    "security",
)


def _load_alert(alert_id: str) -> dict[str, Any]:
    listing = store.get("alerts")
    for item in listing["items"]:
        if item["id"] == alert_id:
            timelines = store.get("alerts/timeline") or {}
            return {**item, "timeline": timelines.get(alert_id, [])}
    raise not_found("alert", alert_id)


@router.get("", summary="List alerts")
def list_alerts(
    severity: str | None = Query(None, description="Comma-separated severities."),
    status: str | None = Query(None, description="Comma-separated statuses."),
    category: str | None = Query(None, description="Comma-separated categories."),
    start: params.TimeFrom = None,
    end: params.TimeTo = None,
    limit: params.Limit = 50,
    offset: params.Offset = 0,
    order: str = Query(
        "-triggered_at", description="Sort on triggered_at, newest first by default."
    ),
) -> Any:
    severities = params.csv_values(severity, SEVERITIES, "severity")
    statuses = params.csv_values(status, STATUSES, "status")
    categories = params.csv_values(category, CATEGORIES, "category")
    if order not in ("triggered_at", "-triggered_at"):
        raise bad_request(
            "Query parameter 'order' must be one of: triggered_at, -triggered_at.",
            {"loc": ["query", "order"]},
        )

    payload = store.get("alerts")
    items = [
        item
        for item in payload["items"]
        if params.matches(item["severity"], severities)
        and params.matches(item["status"], statuses)
        and params.matches(item["category"], categories)
    ]
    items.sort(key=lambda item: item["triggered_at"], reverse=order.startswith("-"))
    payload["items"], payload["total"] = params.page(items, limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload


@router.get("/active", summary="Currently active alerts")
def get_active() -> Any:
    """Derived from the alert list so acknowledgements are reflected immediately."""
    active = [item for item in store.get("alerts")["items"] if item["status"] == "active"]
    active.sort(key=lambda item: item["triggered_at"], reverse=True)
    return {
        "count": len(active),
        "critical_count": sum(1 for item in active if item["severity"] == "critical"),
        "items": [
            {
                "id": item["id"],
                "severity": item["severity"],
                "category": item["category"],
                "status": item["status"],
                "title": item["title"],
                "position": {
                    "lat": item["position"]["lat"],
                    "lon": item["position"]["lon"],
                },
                "triggered_at": item["triggered_at"],
                "is_acknowledged": item["acknowledged"]["at"] is not None,
            }
            for item in active[:20]
        ],
    }


@router.get("/{alert_id}", summary="Alert details")
def get_alert(alert_id: str) -> Any:
    return _load_alert(alert_id)


@router.patch("/{alert_id}/acknowledge", summary="Acknowledge an alert")
def acknowledge_alert(
    alert_id: str,
    
    body: dict[str, Any] | None = None,
) -> Any:
    alert = _load_alert(alert_id)
    if alert["status"] != "active":
        raise conflict(
            f"Alert '{alert_id}' is already {alert['status']}.",
            {"alert_id": alert_id, "status": alert["status"]},
        )

    body = body or {}
    note = body.get("note")
    if note is not None and (not isinstance(note, str) or len(note) > 2000):
        raise bad_request("Field 'note' must be a string of at most 2000 characters.")

    now = to_iso(utcnow())
    alert["status"] = "acknowledged"
    alert["acknowledged"] = {"at": now, "by": body.get("by") or "explorer", "note": note}
    alert["timeline"].append(
        {"event": "acknowledged", "at": now, "by": alert["acknowledged"]["by"]}
    )

    listing = store.get("alerts")
    listing["items"] = [alert if item["id"] == alert_id else item for item in listing["items"]]
    store.set("alerts", listing)

    timelines = store.get("alerts/timeline") or {}
    timelines[alert_id] = alert["timeline"]
    store.set("alerts/timeline", timelines)

    return alert
