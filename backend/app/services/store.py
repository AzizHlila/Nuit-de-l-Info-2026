"""Store factory: MongoDB when MONGO_URL is set, in-memory mock data otherwise.

Routers import ``store`` from here and never branch on the backend.

    MONGO_URL                 behaviour
    "" (default)              in-memory, seeded from app/mock/v1 at boot
    mongodb://host:port       MongoDB, seeded from app/mock/v1 (MONGO_SEED=1)
"""

from __future__ import annotations

import logging
import os

from app.services.mock_store import MockStore
from app.services.mongo_store import MongoStore

logger = logging.getLogger(__name__)

MONGO_URL = os.getenv("MONGO_URL", "").strip()
MONGO_DB = os.getenv("MONGO_DB", "explorerdb").strip()
MONGO_SEED = os.getenv("MONGO_SEED", "1").strip() not in ("0", "false", "False")


def build_store() -> MockStore | MongoStore:
    if not MONGO_URL:
        logger.info("MONGO_URL not set: serving in-memory mock data")
        return MockStore()
    logger.info("Using MongoDB %s (db=%s, seed=%s)", MONGO_URL, MONGO_DB, MONGO_SEED)
    return MongoStore(MONGO_URL, MONGO_DB, seed=MONGO_SEED)


store = build_store()
