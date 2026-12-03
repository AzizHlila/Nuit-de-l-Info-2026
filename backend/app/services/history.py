"""Shared shaping of columnar history payloads (API_SPEC.md §5.2, §6.2, §8.4).

Environment, health and device telemetry all return the same shape, so the
filtering / projection / pagination logic lives here once.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from app.services import params
from app.services.errors import bad_request
from app.services.timeutil import to_iso


def shape_history(
    payload: dict[str, Any],
    *,
    start: datetime,
    end: datetime,
    metrics: str | None,
    interval: str,
    limit: int,
    offset: int,
    param_prefix: str = "",
) -> dict[str, Any]:
    """Filter a columnar history payload by range and metrics, then paginate it."""
    items = [
        item
        for item in payload["items"]
        if start <= datetime.fromisoformat(item["timestamp"].replace("Z", "+00:00")) <= end
    ]

    payload["metrics"] = list(payload["metrics"])
    if metrics:
        selected = params.csv_values(metrics, payload["metrics"], f"{param_prefix}metrics")
        payload["metrics"] = [key for key in payload["metrics"] if key in selected]
    missing = [key for key in payload["metrics"] if key not in payload["units"]]
    if missing:
        raise bad_request(
            f"Requested metric(s) are not available: {', '.join(missing)}.",
            {"available": sorted(payload["units"])},
        )

    payload["units"] = {key: payload["units"][key] for key in payload["metrics"]}
    payload["items"] = [
        {
            "timestamp": item["timestamp"],
            "values": {key: item["values"].get(key) for key in payload["metrics"]},
        }
        for item in items
    ]

    payload["from"] = to_iso(start)
    payload["to"] = to_iso(end)
    if interval != "auto":
        payload["interval"] = interval

    payload["items"], payload["total"] = params.page(payload["items"], limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload
