"""UTC time helpers and the timestamp-shifting logic used for mock data.

Mock files store absolute ISO 8601 timestamps around a fixed demo date. At load
time the whole mock timeline is shifted so that its newest timestamp equals the
server start time, which keeps "updated Xs ago" labels plausible without making
the JSON files relative or unreadable.
"""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from typing import Any

ISO_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$")


def utcnow() -> datetime:
    """Current UTC time, truncated to the second (mock data has second precision)."""
    return datetime.now(timezone.utc).replace(microsecond=0)


def to_iso(value: datetime) -> str:
    return value.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso(raw: str) -> datetime:
    parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def is_iso_timestamp(value: Any) -> bool:
    return isinstance(value, str) and bool(ISO_RE.match(value))


def shift_timestamp(raw: str, delta: timedelta) -> str:
    return to_iso(parse_iso(raw) + delta)


def shift_payload(payload: Any, delta: timedelta) -> Any:
    """Recursively shift every ISO 8601 timestamp inside a JSON-like structure."""
    if isinstance(payload, dict):
        return {key: shift_payload(value, delta) for key, value in payload.items()}
    if isinstance(payload, list):
        return [shift_payload(item, delta) for item in payload]
    if is_iso_timestamp(payload):
        return shift_timestamp(payload, delta)
    return payload


def newest_timestamp(payload: Any) -> datetime | None:
    """Return the latest ISO 8601 timestamp found anywhere in the payload."""
    found: list[datetime] = []

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)
        elif is_iso_timestamp(node):
            found.append(parse_iso(node))

    walk(payload)
    return max(found) if found else None
