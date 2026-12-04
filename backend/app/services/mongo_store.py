"""MongoDB-backed store.

Same interface as :class:`app.services.mock_store.MockStore`, so routers never
learn where the data lives. Two kinds of data are kept:

* **State** — one document per mock file, in the ``state`` collection:
  ``_id="health/current"``, ``value={...}``. Small, always overwritten.
* **Samples** — one document per simulator tick, in one collection per stream
  (``env_samples``, ``health_samples``, ``location_samples``, ``camp_samples``,
  ``robot_samples``). This is the append-only synthetic history.
"""

from __future__ import annotations

import json
import logging
from copy import deepcopy
from datetime import datetime
from pathlib import Path
from typing import Any

from pymongo import ASCENDING, MongoClient
from pymongo.collection import Collection
from pymongo.errors import PyMongoError

from app.services.timeutil import parse_iso, shift_payload, to_iso, utcnow

logger = logging.getLogger(__name__)

MOCK_ROOT = Path(__file__).resolve().parent.parent / "mock" / "v1"

# All mock files are written around this instant (API_SPEC.md examples).
DEMO_NOW = parse_iso("2026-12-03T10:15:00Z")

STATE_COLLECTION = "state"

# stream -> collection holding its samples
SAMPLE_COLLECTIONS = {
    "environment": "env_samples",
    "health": "health_samples",
    "location": "location_samples",
    "camp": "camp_samples",
    "robot": "robot_samples",
    "robot_location": "robot_location_samples",
}


class MongoStore:
    def __init__(
        self,
        url: str,
        database: str,
        *,
        seed: bool = True,
        root: Path = MOCK_ROOT,
        timeout_ms: int = 5000,
    ) -> None:
        self.url = url
        self.database_name = database
        self.seed = seed
        self.root = root
        self.client = MongoClient(url, serverSelectionTimeoutMS=timeout_ms, tz_aware=True)
        self.db = self.client[database]
        self.collection: Collection = self.db[STATE_COLLECTION]
        self.sample_collections: dict[str, Collection] = {
            stream: self.db[name] for stream, name in SAMPLE_COLLECTIONS.items()
        }
        self.booted_at = utcnow()

    # ------------------------------------------------------------------ loading

    def _read_mock_files(self) -> dict[str, Any]:
        raw: dict[str, Any] = {}
        for file in sorted(self.root.rglob("*.json")):
            key = file.relative_to(self.root).with_suffix("").as_posix()
            with file.open(encoding="utf-8") as handle:
                raw[key] = json.load(handle)
        return raw

    def _seed_from_files(self) -> int:
        delta = utcnow() - DEMO_NOW
        documents = [
            {
                "_id": key,
                "value": shift_payload(value, delta),
                "updated_at": utcnow(),
                "source": "mock",
            }
            for key, value in self._read_mock_files().items()
        ]
        if not documents:
            return 0
        self.collection.drop()
        self.collection.insert_many(documents)
        return len(documents)

    def load(self) -> None:
        """Verify the connection, then seed depending on MONGO_SEED."""
        try:
            self.client.admin.command("ping")
        except PyMongoError as exc:  # pragma: no cover - startup failure
            raise RuntimeError(
                f"Cannot reach MongoDB at {self.url!r} (database {self.database_name!r}): {exc}"
            ) from exc

        existing = self.collection.count_documents({})
        if self.seed or existing == 0:
            count = self._seed_from_files()
            logger.info("MongoDB %s seeded with %d documents", self.database_name, count)
        else:
            logger.info(
                "MongoDB %s kept as-is (%d documents, MONGO_SEED=0)",
                self.database_name,
                existing,
            )

    def reset(self) -> None:
        self._seed_from_files()

    # ------------------------------------------------------------------ accessors

    def get(self, key: str) -> Any | None:
        document = self.collection.find_one({"_id": key})
        return deepcopy(document["value"]) if document else None

    def set(self, key: str, value: Any) -> Any:
        self.collection.update_one(
            {"_id": key},
            {"$set": {"value": value, "updated_at": utcnow()}},
            upsert=True,
        )
        return deepcopy(value)

    def keys(self) -> list[str]:
        return sorted(document["_id"] for document in self.collection.find({}, {"_id": 1}))

    # ------------------------------------------------------------ time series

    def _ensure_index(self, stream: str) -> Collection:
        collection = self.sample_collections[stream]
        if not collection.index_information():
            collection.create_index([("ts", ASCENDING)])
        return collection

    def append_sample(
        self,
        stream: str,
        timestamp: datetime,
        values: dict[str, Any],
        subject: str | None = None,
    ) -> None:
        """Append one sample. ``subject`` disambiguates streams shared by several
        sources, e.g. one ``robot_location`` stream for every robot."""
        document: dict[str, Any] = {
            "ts": timestamp,
            "timestamp": to_iso(timestamp),
            "values": dict(values),
        }
        if subject is not None:
            document["subject"] = subject
        self._ensure_index(stream).insert_one(document)

    def append_samples(self, stream: str, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        documents = [
            {
                "ts": parse_iso(row["timestamp"]),
                "timestamp": row["timestamp"],
                "values": dict(row["values"]),
                **({"subject": row["subject"]} if "subject" in row else {}),
            }
            for row in rows
        ]
        self._ensure_index(stream).insert_many(documents)

    def read_samples(
        self,
        stream: str,
        *,
        start: datetime,
        end: datetime,
        limit: int = 5000,
        subject: str | None = None,
    ) -> list[dict[str, Any]]:
        query: dict[str, Any] = {"ts": {"$gte": start, "$lte": end}}
        if subject is not None:
            query["subject"] = subject
        cursor = (
            self.sample_collections[stream]
            .find(query, {"timestamp": 1, "values": 1})
            .sort("ts", ASCENDING)
        )
        rows = [{"timestamp": doc["timestamp"], "values": doc["values"]} for doc in cursor]
        return rows[-limit:]

    def count_samples(self, stream: str, subject: str | None = None) -> int:
        collection = self.sample_collections[stream]
        if subject is None:
            return collection.count_documents({})
        return collection.count_documents({"subject": subject})

    def close(self) -> None:
        self.client.close()
