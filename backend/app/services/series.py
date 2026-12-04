"""Metric registry and shaping of time-series samples.

The simulator writes one *sample* per tick and per stream:

    {"timestamp": "2026-12-03T10:15:00Z", "values": {"air_temperature": 41.5, ...}}

History endpoints turn a list of samples into the columnar payload documented in
API_SPEC.md (§5.2, §6.2, §8.4), keeping only the requested metrics.
"""

from __future__ import annotations

from typing import Any, Iterable

from app.services import params
from app.services.errors import bad_request
from app.services.timeutil import parse_iso, to_iso

# stream -> metric -> unit. This is the single source of truth for what the
# simulator may write, and for what history endpoints can return.
STREAMS: dict[str, dict[str, str]] = {
    "environment": {
        "air_temperature": "°C",
        "feels_like": "°C",
        "humidity": "%",
        "pressure": "hPa",
        "wind_speed": "m/s",
        "wind_gust": "m/s",
        "wind_direction": "deg",
        "uv_index": "index",
        "dust_concentration": "µg/m³",
        "solar_irradiance": "W/m²",
    },
    "health": {
        "heart_rate": "bpm",
        "spo2": "% SpO2",
        "body_temperature": "°C",
        "respiration_rate": "breaths/min",
        "hrv": "ms",
        "hydration": "%",
        "fatigue_index": "index",
    },
    "location": {
        "lat": "deg",
        "lon": "deg",
        "altitude_m": "m",
        "speed_mps": "m/s",
        "heading_deg": "deg",
        "satellites": "count",
        "distance_to_camp_m": "m",
    },
    "camp": {
        "water_level_l": "L",
        "battery_percent": "%",
        "solar_output_w": "W",
        "wind_output_w": "W",
        "consumption_w": "W",
    },
    "robot": {
        "battery_percent": "%",
        "motor_temperature": "°C",
        "cargo_weight_kg": "kg",
        "distance_to_explorer_m": "m",
    },
    # One document per robot per tick, keyed by the sample's "robot_id".
    "robot_location": {
        "lat": "deg",
        "lon": "deg",
        "altitude_m": "m",
        "heading_deg": "deg",
        "distance_to_camp_m": "m",
        "battery_percent": "%",
    },
}

# Metrics that must stay integers when returned (counts).
INTEGER_METRICS = {"satellites"}

# Allowed downsampling intervals, in seconds. `auto` picks one from the span.
INTERVAL_SECONDS = {
    "1m": 60,
    "5m": 300,
    "15m": 900,
    "1h": 3600,
    "1d": 86400,
}


def resolve_interval(interval: str, start, end) -> int:
    """Bucket width in seconds. `auto` targets ~60 points over the range."""
    if interval in INTERVAL_SECONDS:
        return INTERVAL_SECONDS[interval]
    span = max((end - start).total_seconds(), 1.0)
    return max(5, int(span / 60))


def _bucket_key(timestamp: str, width_s: int) -> str:
    """Floor an ISO timestamp to the start of its bucket."""
    moment = parse_iso(timestamp)
    epoch = int(moment.timestamp())
    return to_iso(moment.fromtimestamp(epoch - epoch % width_s, tz=moment.tzinfo))


def units_for(stream: str) -> dict[str, str]:
    return dict(STREAMS.get(stream, {}))


def validate_metrics(stream: str, raw: str | None, param: str = "metrics") -> list[str] | None:
    """Validate a comma-separated metric filter against the stream registry."""
    available = STREAMS.get(stream, {})
    if raw is None:
        return None
    selected = params.csv_values(raw, available, param)
    return [key for key in available if key in selected]


def columnar_payload(
    samples: Iterable[dict[str, Any]],
    *,
    stream: str,
    start,
    end,
    metrics: list[str] | None,
    limit: int,
    offset: int,
    interval: str | None = None,
) -> dict[str, Any]:
    """Build the shared columnar history payload from raw samples.

    Samples are aggregated per bucket (mean), which keeps a 5 s stream usable over a
    multi-hour range without shipping thousands of points to the chart.
    """
    registry = STREAMS[stream]
    columns = metrics or list(registry)
    width_s = resolve_interval(interval or "auto", start, end)

    buckets: dict[str, dict[str, list[float]]] = {}
    for sample in samples:
        key = _bucket_key(sample["timestamp"], width_s)
        bucket = buckets.setdefault(key, {column: [] for column in columns})
        for column in columns:
            value = sample["values"].get(column)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                bucket[column].append(value)

    items = [
        {
            "timestamp": key,
            "values": {
                column: (
                    round(sum(values) / len(values))
                    if column in INTEGER_METRICS
                    else round(sum(values) / len(values), 2)
                )
                if values
                else None
                for column, values in bucket.items()
            },
        }
        for key, bucket in sorted(buckets.items())
    ]
    page, total = params.page(items, limit, offset)

    payload: dict[str, Any] = {
        "from": to_iso(start),
        "to": to_iso(end),
        "metrics": columns,
        "units": {key: registry[key] for key in columns},
        "items": page,
        "total": total,
        "limit": limit,
        "offset": offset,
    }
    if interval is not None:
        payload["interval"] = interval
    return payload


def flat_payload(
    samples: Iterable[dict[str, Any]],
    *,
    start,
    end,
    limit: int,
    offset: int,
) -> dict[str, Any]:
    """Location history is a list of GeoPoint-like rows, not columns."""
    items = [{"timestamp": sample["timestamp"], **sample["values"]} for sample in samples]
    page, total = params.page(items, limit, offset)
    return {
        "from": to_iso(start),
        "to": to_iso(end),
        "items": page,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


def unsupported(stream: str, metrics: list[str]) -> list[str]:
    return [key for key in metrics if key not in STREAMS.get(stream, {})]


def bad_metric_error(stream: str, metrics: list[str]) -> Exception:
    return bad_request(
        f"Metric(s) are not produced by stream '{stream}': {', '.join(metrics)}.",
        {"stream": stream, "available": sorted(STREAMS.get(stream, {}))},
    )
