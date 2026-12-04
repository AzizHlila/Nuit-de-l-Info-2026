"""Explorer health endpoints: current vitals, history, activity and status."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Query

from app.services import params, series
from app.services.errors import bad_request
from app.services.history import shape_history
from app.services.store import store

router = APIRouter(prefix="/health", tags=["health"])

INTERVALS = ("1m", "5m", "15m", "1h", "1d", "auto")
BUCKETS = ("15m", "1h", "1d")


@router.get("/current", summary="Latest health measurements")
def get_current() -> Any:
    return store.get("health/current")


@router.get("/history", summary="Health time series")
def get_history(
    start: params.TimeFrom = None,
    end: params.TimeTo = None,
    metrics: str | None = Query(None, description="Comma-separated metric names."),
    interval: str = Query("auto", description="Downsampling interval."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    if interval not in INTERVALS:
        raise bad_request(
            f"Query parameter 'interval' must be one of: {', '.join(INTERVALS)}.",
            {"loc": ["query", "interval"]},
        )
    resolved = params.resolve_range(
        start, end, default_span=timedelta(hours=6), max_span=timedelta(days=7)
    )
    selected = series.validate_metrics("health", metrics)
    samples = store.read_samples("health", start=resolved[0], end=resolved[1])
    if samples:
        return series.columnar_payload(
            samples,
            stream="health",
            start=resolved[0],
            end=resolved[1],
            metrics=selected,
            limit=limit,
            offset=offset,
            interval=interval,
        )
    return shape_history(
        store.get("health/history"),
        start=resolved[0],
        end=resolved[1],
        metrics=metrics,
        interval=interval,
        limit=limit,
        offset=offset,
    )


@router.get("/activity", summary="Activity buckets over the day")
def get_activity(
    start: params.TimeFrom = None,
    end: params.TimeTo = None,
    bucket: str = Query("1h", description="Bucket size."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    if bucket not in BUCKETS:
        raise bad_request(
            f"Query parameter 'bucket' must be one of: {', '.join(BUCKETS)}.",
            {"loc": ["query", "bucket"]},
        )
    params.resolve_range(start, end, default_span=timedelta(hours=12), max_span=timedelta(days=7))

    payload = store.get("health/activity")
    payload["bucket"] = bucket
    payload["items"], payload["total"] = params.page(payload["items"], limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload


@router.get("/status", summary="Aggregated health status and recommendations")
def get_status() -> Any:
    return store.get("health/status")
