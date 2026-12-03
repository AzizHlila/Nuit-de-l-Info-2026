"""Remote life assistance: vigilance state and check-ins (API_SPEC.md §6.5, §6.6).

Mounted under /health by the main app so the frontend sees /health/vigilance and
/health/checkins, matching the shared health namespace.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter

from app.services.errors import bad_request
from app.services.store import store
from app.services.timeutil import to_iso, utcnow
from app.simulation.engine import engine

router = APIRouter(prefix="/health", tags=["health"])

CHECKIN_KINDS = ("ok", "help")


def _vigilance_after_checkin(kind: str, at) -> dict[str, Any]:
    interval = store.get("health/vigilance")["checkin_interval_minutes"]
    return {
        "level": "nominal" if kind == "ok" else "critical",
        "minutes_since_checkin": 0,
        "next_checkin_due_at": to_iso(at + timedelta(minutes=interval)),
    }


@router.get("/vigilance", summary="Vigilance state forwarded to Star Command")
def get_vigilance() -> Any:
    return store.get("health/vigilance")


@router.post("/checkins", status_code=201, summary="Record an 'I am OK' check-in")
def create_checkin(body: dict[str, Any]) -> Any:
    kind = body.get("kind")
    if kind not in CHECKIN_KINDS:
        raise bad_request(
            f"Field 'kind' must be one of: {', '.join(CHECKIN_KINDS)}.",
            {"allowed": list(CHECKIN_KINDS)},
        )
    note = body.get("note")
    if note is not None and (not isinstance(note, str) or len(note) > 2000):
        raise bad_request("Field 'note' must be a string of at most 2000 characters.")

    checkins = store.get("health/checkins")
    number = checkins["last_id"] + 1
    now = utcnow()

    record = {
        "id": f"checkin-{number:04d}",
        "kind": kind,
        "at": to_iso(now),
        "note": note,
    }
    checkins["items"] = [record, *checkins["items"]][:50]
    checkins["last_id"] = number
    checkins["total"] = len(checkins["items"])
    store.set("health/checkins", checkins)

    vigilance = store.get("health/vigilance")
    vigilance.update(
        {
            "timestamp": record["at"],
            "level": "nominal" if kind == "ok" else "critical",
            "consciousness_confirmed": True,
            "last_checkin_at": record["at"],
            "minutes_since_checkin": 0,
            "escalation": {
                **vigilance["escalation"],
                "next_checkin_due_at": to_iso(
                    now + timedelta(minutes=vigilance["checkin_interval_minutes"])
                ),
                "hq_notified": kind == "help",
            },
        }
    )
    if kind == "help":
        vigilance["summary"] = "Explorer requested help via check-in."
    store.set("health/vigilance", vigilance)

    # Feed the simulator: a check-in rehydrates the explorer and relaxes vigilance,
    # so the next ticks reflect it in the vitals and the history samples.
    engine.checkin(kind)

    return {**record, "vigilance": _vigilance_after_checkin(kind, now)}
