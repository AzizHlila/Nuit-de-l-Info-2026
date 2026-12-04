"""In-memory store for the mock dataset.

JSON files under ``app/mock/v1`` are loaded once at startup and their whole timeline
is shifted so that the demo reference time becomes "now" at boot. The result is kept
in memory so the PATCH endpoints can mutate it during a demo session.

Replacing this module with the simulation engine (``app/simulation/engine.py``) is
the only change needed to move from mock data to simulated data: routers only call
``store.get()`` / ``store.set()``.
"""

from __future__ import annotations

import json
from collections import deque
from copy import deepcopy
from datetime import datetime
from pathlib import Path
from typing import Any

from app.services.timeutil import shift_payload, to_iso, utcnow, parse_iso

MOCK_ROOT = Path(__file__).resolve().parent.parent / "mock" / "v1"

# All mock files are written around this instant (API_SPEC.md examples).
DEMO_NOW = parse_iso("2026-12-03T10:15:00Z")

# In-memory fallback when MongoDB is not configured.
MAX_SAMPLES = 20_000


class MockStore:
    def __init__(self, root: Path = MOCK_ROOT) -> None:
        self.root = root
        self._data: dict[str, Any] = {}
        self._initial: dict[str, Any] = {}
        self._samples: dict[str, deque] = {}
        self.booted_at = utcnow()

    def load(self) -> None:
        raw: dict[str, Any] = {}
        for file in sorted(self.root.rglob("*.json")):
            key = file.relative_to(self.root).with_suffix("").as_posix()
            with file.open(encoding="utf-8") as handle:
                raw[key] = json.load(handle)

        delta = utcnow() - DEMO_NOW
        self._data = {
            key: shift_payload(value, delta)
            for key, value in raw.items()
            # Keep the original data for resets during a demo session.
            if not key.endswith(".initial")
        }
        self._initial = deepcopy(self._data)

    def reset(self) -> None:
        self._data = deepcopy(self._initial)

    def get(self, key: str) -> Any | None:
        value = self._data.get(key)
        return deepcopy(value) if value is not None else None

    def set(self, key: str, value: Any) -> Any:
        self._data[key] = deepcopy(value)
        return deepcopy(value)

    def keys(self) -> list[str]:
        return sorted(self._data)

    # ------------------------------------------------------------ time series

    def append_sample(
        self,
        stream: str,
        timestamp: datetime,
        values: dict[str, Any],
        subject: str | None = None,
    ) -> None:
        row: dict[str, Any] = {"timestamp": to_iso(timestamp), "values": dict(values)}
        if subject is not None:
            row["subject"] = subject
        self._samples.setdefault(stream, deque(maxlen=MAX_SAMPLES)).append(row)

    def append_samples(self, stream: str, rows: list[dict[str, Any]]) -> None:
        series = self._samples.setdefault(stream, deque(maxlen=MAX_SAMPLES))
        for row in rows:
            series.append(deepcopy(row))

    def read_samples(
        self,
        stream: str,
        *,
        start: datetime,
        end: datetime,
        limit: int = 5000,
        subject: str | None = None,
    ) -> list[dict[str, Any]]:
        rows = [
            deepcopy(sample)
            for sample in self._samples.get(stream, ())
            if start <= parse_iso(sample["timestamp"]) <= end
            and (subject is None or sample.get("subject") == subject)
        ]
        rows.sort(key=lambda item: item["timestamp"])
        return rows[-limit:]

    def count_samples(self, stream: str, subject: str | None = None) -> int:
        if subject is None:
            return len(self._samples.get(stream, ()))
        return sum(1 for row in self._samples.get(stream, ()) if row.get("subject") == subject)


store = MockStore()
