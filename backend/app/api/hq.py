"""Star Command HQ reporting (API_SPEC.md §13)."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Query

from app.services import params
from app.services.errors import bad_request, not_found
from app.services.store import store
from app.services.timeutil import parse_iso, to_iso, utcnow

router = APIRouter(prefix="/hq", tags=["hq"])

REPORT_STATUSES = ("queued", "sent", "failed")
CHANNELS = ("satellite", "hf_radio", "beacon")


def _with_schedule(report: dict[str, Any], interval_minutes: int) -> dict[str, Any]:
    """Add the fields the header chip needs without storing derived values."""
    now = utcnow()
    due = parse_iso(report["generated_at"]) + timedelta(minutes=interval_minutes)
    return {
        **report,
        "next_due_at": to_iso(due),
        "minutes_until_due": int((due - now).total_seconds() // 60),
    }


@router.get("/reports", summary="Reports sent to Star Command")
def list_reports(
    status: str | None = Query(None, description="Comma-separated report statuses."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    statuses = params.csv_values(status, REPORT_STATUSES, "status")

    payload = store.get("hq/reports")
    items = [item for item in payload["items"] if params.matches(item["status"], statuses)]
    items, total = params.page(items, limit, offset)
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.get("/reports/latest", summary="Last transmitted status")
def get_latest_report() -> Any:
    payload = store.get("hq/reports")
    if not payload["items"]:
        raise not_found("hq report", "latest")
    latest = max(payload["items"], key=lambda item: item["generated_at"])
    return _with_schedule(latest, payload["reporting_interval_minutes"])


@router.post("/reports", status_code=202, summary="Transmit a status report")
def create_report(body: dict[str, Any] | None = None) -> Any:
    payload = store.get("hq/reports")
    body = body or {}

    channel = body.get("channel", "satellite")
    if channel not in CHANNELS:
        raise bad_request(
            f"Field 'channel' must be one of: {', '.join(CHANNELS)}.",
            {"allowed": list(CHANNELS)},
        )
    note = body.get("note")
    if note is not None and (not isinstance(note, str) or len(note) > 2000):
        raise bad_request("Field 'note' must be a string of at most 2000 characters.")

    health_level = store.get("health/status")["level"]
    vigilance_level = store.get("health/vigilance")["level"]
    number = payload["last_id"] + 1
    now = utcnow()

    report = {
        "id": f"report-{number:04d}",
        "status": "queued",
        "generated_at": to_iso(now),
        "sent_at": None,
        "channel": channel,
        "health_level": health_level,
        "vigilance_level": vigilance_level,
        "summary": "Manual report queued." + (f" {note}" if note else ""),
    }
    payload["items"] = [report, *payload["items"]][:200]
    payload["last_id"] = number
    payload["total"] = len(payload["items"])
    store.set("hq/reports", payload)

    return _with_schedule(report, payload["reporting_interval_minutes"])
