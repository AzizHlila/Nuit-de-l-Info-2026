"""Camp infrastructure endpoints: overview, water, energy, structures, equipment."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query

from app.services import params
from app.services.errors import bad_request
from app.services.store import store

router = APIRouter(prefix="/camp", tags=["camp"])

INFRA_TYPES = (
    "solar_array",
    "wind_turbine",
    "water_pump",
    "generator",
    "communication",
    "shelter",
    "sensor_mast",
    "helipad",
)
INFRA_STATUSES = ("online", "degraded", "offline", "maintenance")
EQUIPMENT_STATUSES = ("ready", "low_battery", "faulty", "in_use")
SORTIES = ("short", "long", "emergency")
INFRA_STATUSES = ("online", "degraded", "offline", "maintenance")
EQUIPMENT_STATUSES = ("ready", "low_battery", "faulty", "in_use")


@router.get("/overview", summary="Camp summary")
def get_overview() -> Any:
    return store.get("camp/overview")


@router.get("/water", summary="Water reserves and consumption")
def get_water() -> Any:
    return store.get("camp/water")


@router.get("/energy", summary="Energy production, storage and consumption")
def get_energy() -> Any:
    return store.get("camp/energy")


@router.get("/equipment/readiness", summary="Sortie kit readiness")
def get_readiness(
    sortie: str = Query("long", description="Sortie type: short, long or emergency."),
) -> Any:
    """Does the explorer carry everything needed, and is it operational?"""
    if sortie not in SORTIES:
        raise bad_request(
            f"Query parameter 'sortie' must be one of: {', '.join(SORTIES)}.",
            {"allowed": list(SORTIES)},
        )

    payload = store.get("camp/equipment/readiness")
    payload["sortie"] = sortie
    return payload


@router.get("/infrastructure", summary="Camp structures and systems")
def get_infrastructure(
    type: str | None = Query(None, description="Comma-separated infrastructure types."),
    status: str | None = Query(None, description="Comma-separated statuses."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    types = params.csv_values(type, INFRA_TYPES, "type")
    statuses = params.csv_values(status, INFRA_STATUSES, "status")

    payload = store.get("camp/infrastructure")
    items = [
        item
        for item in payload["items"]
        if params.matches(item["type"], types) and params.matches(item["status"], statuses)
    ]
    payload["items"], payload["total"] = params.page(items, limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload


@router.get("/equipment", summary="Equipment inventory")
def get_equipment(
    status: str | None = Query(None, description="Comma-separated equipment statuses."),
    limit: params.Limit = 50,
    offset: params.Offset = 0,
) -> Any:
    statuses = params.csv_values(status, EQUIPMENT_STATUSES, "status")

    payload = store.get("camp/equipment")
    items = [item for item in payload["items"] if params.matches(item["status"], statuses)]
    payload["items"], payload["total"] = params.page(items, limit, offset)
    payload["limit"], payload["offset"] = limit, offset
    return payload
