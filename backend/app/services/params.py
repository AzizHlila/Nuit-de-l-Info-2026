"""Query parameter helpers and enum validation shared by every router."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Annotated, Any, Iterable

from fastapi import Query

from app.services.errors import bad_request
from app.services.timeutil import utcnow

Limit = Annotated[int, Query(ge=1, le=200, description="Maximum number of items.")]
Offset = Annotated[int, Query(ge=0, description="Number of items to skip.")]
TimeFrom = Annotated[
    datetime | None,
    Query(alias="from", description="Inclusive ISO 8601 UTC start of the range."),
]
TimeTo = Annotated[
    datetime | None,
    Query(alias="to", description="Inclusive ISO 8601 UTC end of the range."),
]


def as_aware(value: datetime) -> datetime:
    return value if value.tzinfo is not None else value.replace(tzinfo=utcnow().tzinfo)


def resolve_range(
    start: datetime | None,
    end: datetime | None,
    *,
    default_span: timedelta,
    max_span: timedelta,
) -> tuple[datetime, datetime]:
    """Normalise from/to defaults, ordering and maximum span for a time range."""
    resolved_end = as_aware(end) if end is not None else utcnow()
    resolved_start = as_aware(start) if start is not None else resolved_end - default_span
    if resolved_start > resolved_end:
        raise bad_request(
            "Query parameter 'from' must be earlier than or equal to 'to'.",
            {"from": resolved_start.isoformat(), "to": resolved_end.isoformat()},
        )
    if resolved_end - resolved_start > max_span:
        raise bad_request(
            "Requested range is too large.",
            {"max_span_hours": max_span.total_seconds() / 3600},
        )
    return resolved_start, resolved_end


def csv_values(raw: str | None, allowed: Iterable[str], param: str) -> set[str] | None:
    """Parse a comma-separated filter and validate it against the documented enum."""
    if raw is None:
        return None
    values = {part.strip() for part in raw.split(",") if part.strip()}
    if not values:
        return None
    allowed_set = set(allowed)
    unknown = sorted(values - allowed_set)
    if unknown:
        raise bad_request(
            f"Query parameter '{param}' contains unsupported value(s): {', '.join(unknown)}.",
            {"param": param, "allowed": sorted(allowed_set)},
        )
    return values


def page(items: list[Any], limit: int, offset: int) -> tuple[list[Any], int]:
    return items[offset : offset + limit], len(items)


def matches(value: Any, allowed: set[str] | None) -> bool:
    return allowed is None or value in allowed
