"""GET /dashboard — single aggregated snapshot for the home screen."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from app.services.store import store

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", summary="Aggregated dashboard snapshot")
def get_dashboard() -> Any:
    return store.get("dashboard")
