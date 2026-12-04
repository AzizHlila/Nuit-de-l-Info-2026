"""FastAPI application entry point.

    uvicorn app.main:app --reload
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from app.api import (
    alerts,
    camp,
    checklists,
    dashboard,
    devices,
    environment,
    health,
    hq,
    location,
    mapview,
    missions,
    robots,
    simulation,
    vigilance,
)
from app.services.errors import install_error_handlers
from app.services.middleware import install_middleware
from app.services.store import store
from app.simulation.engine import engine

API_PREFIX = "/api/v1"

# The simulator starts with the app. Set SIM_ENABLED=0 to serve the frozen seed only.
SIMULATION_ENABLED = os.getenv("SIM_ENABLED", "1").strip() not in ("0", "false", "False")

MODULES = (
    dashboard,
    environment,
    health,
    vigilance,
    location,
    devices,
    robots,
    alerts,
    camp,
    missions,
    checklists,
    hq,
    mapview,
    simulation,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    store.load()
    if SIMULATION_ENABLED:
        await engine.start()
    try:
        yield
    finally:
        if SIMULATION_ENABLED:
            await engine.stop()
        close = getattr(store, "close", None)
        if close:
            close()


app = FastAPI(
    title="Explorer Assistance Platform — API",
    description=(
        "Implements the contract in backend/API_SPEC.md. Data is seeded from app/mock/v1 "
        "into MongoDB when MONGO_URL is set, and served in-memory otherwise."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

install_middleware(app)
install_error_handlers(app)

v1 = APIRouter()
for module in MODULES:
    v1.include_router(module.router)

app.include_router(v1, prefix=API_PREFIX)
