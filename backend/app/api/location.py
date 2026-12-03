"""GPS endpoints: current position, track history and planned route.

History is served from the location samples the simulation engine appends every
10 s; the seeded demo track is only a fallback before the engine has produced
anything.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter

from app.services import params, series
from app.services.store import store
from app.services.timeutil import to_iso

router = APIRouter(prefix="/location", tags=["location"])


@router.get("/current", summary="Current position")
def get_current() -> Any:
    return store.get("location/current")


@router.get("/history", summary="Track history")
def get_history(
    start: params.TimeFrom = None,
    end: params.TimeTo = None,
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    resolved = params.resolve_range(
        start, end, default_span=timedelta(hours=3), max_span=timedelta(days=7)
    )
    samples = store.read_samples("location", start=resolved[0], end=resolved[1])
    if samples:
        return series.flat_payload(
            samples, start=resolved[0], end=resolved[1], limit=limit, offset=offset
        )

    # Before the engine has written anything, serve the seeded demo track.
    payload = store.get("location/history")
    payload["from"], payload["to"] = to_iso(resolved[0]), to_iso(resolved[1])
    payload["items"], payload["total"] = params.page(payload["items"], limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload


@router.get("/route", summary="Planned route and progress")
def get_route() -> Any:
    return store.get("location/route")
