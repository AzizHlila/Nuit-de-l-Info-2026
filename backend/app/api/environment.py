"""Environment endpoints: current readings, history and forecast."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Query

from app.services import params, series
from app.services.errors import bad_request
from app.services.history import shape_history
from app.services.store import store

router = APIRouter(prefix="/environment", tags=["environment"])

INTERVALS = ("1m", "5m", "15m", "1h", "auto")


@router.get("/current", summary="Latest environment readings")
def get_current() -> Any:
    return store.get("environment/current")


@router.get("/history", summary="Environment time series")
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
    selected = series.validate_metrics("environment", metrics)
    samples = store.read_samples("environment", start=resolved[0], end=resolved[1])
    if not samples:
        # Simulation not started yet: fall back to the seeded demo curve.
        return shape_history(
            store.get("environment/history"),
            start=resolved[0],
            end=resolved[1],
            metrics=metrics,
            interval=interval,
            limit=limit,
            offset=offset,
        )
    return series.columnar_payload(
        samples,
        stream="environment",
        start=resolved[0],
        end=resolved[1],
        metrics=selected,
        limit=limit,
        offset=offset,
        interval=interval,
    )


@router.get("/forecast", summary="Short-term environment forecast")
def get_forecast(hours: int = Query(24, ge=1, le=72, description="Forecast horizon.")) -> Any:
    """The dataset holds 24 hourly points; longer horizons wrap around it."""
    payload = store.get("environment/forecast")
    base = payload["items"]
    payload["items"] = [base[index % len(base)] for index in range(hours)]
    payload["hours"] = hours
    payload["total"] = hours
    payload["limit"] = hours
    payload["offset"] = 0
    return payload
