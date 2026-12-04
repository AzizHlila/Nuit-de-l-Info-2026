"""Simulation control endpoints (/system/*).

Backend liveness lives here rather than under /health, which is reserved for the
explorer's health (API_SPEC.md §15). These endpoints drive the simulator: scenario
switch, speed, and direct knobs for heat and storm intensity.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query

from app.services.errors import bad_request
from app.services.store import store
from app.services.timeutil import to_iso, utcnow
from app.simulation.engine import GPS_TICK_SECONDS, TICK_SECONDS, engine
from app.simulation.scenarios import available_with_aliases, get_scenario as resolve_scenario

router = APIRouter(prefix="/system", tags=["system"])

AVAILABLE_SCENARIOS = tuple(available_with_aliases())
MAX_SPEED = 60.0


def _validate_speed(raw: Any) -> float:
    if not isinstance(raw, (int, float)) or isinstance(raw, bool) or raw <= 0:
        raise bad_request("Field 'speed' must be a positive number.")
    if raw > MAX_SPEED:
        raise bad_request(f"Field 'speed' must be at most {MAX_SPEED}.")
    return float(raw)


@router.get("/health", summary="Backend liveness and engine statistics")
def get_health() -> Any:
    payload = store.get("system/health") or {}
    payload["engine_running"] = engine.running
    payload["tick_count"] = engine.tick_count
    payload["gps_samples"] = engine.gps_samples
    payload["updated_at"] = to_iso(utcnow())
    return payload


@router.get("/scenario", summary="Current simulation scenario")
def get_scenario() -> Any:
    payload = store.get("system/scenario") or {}
    payload["updated_at"] = to_iso(utcnow())
    return payload


@router.post("/scenario", status_code=202, summary="Switch simulation scenario")
def set_scenario(body: dict[str, Any]) -> Any:
    scenario = body.get("scenario")
    if scenario not in AVAILABLE_SCENARIOS:
        raise bad_request(
            f"Field 'scenario' must be one of: {', '.join(AVAILABLE_SCENARIOS)}.",
            {"allowed": list(AVAILABLE_SCENARIOS)},
        )
    if "speed" in body:
        engine.set_speed(_validate_speed(body["speed"]))

    # ``resolve_scenario`` maps the frontend aliases (e.g. extreme-heat).
    engine.set_scenario(resolve_scenario(scenario).name)
    return store.get("system/scenario")


@router.patch("/speed", summary="Change simulation speed")
def set_speed(body: dict[str, Any]) -> Any:
    engine.set_speed(_validate_speed(body.get("speed")))
    return {
        "speed": engine.speed,
        "tick_seconds": TICK_SECONDS,
        "gps_tick_seconds": GPS_TICK_SECONDS,
    }


def _number(body: dict[str, Any] | None, field: str, query_value: float | None) -> float:
    """Accept the value either as a JSON body field or as a query parameter."""
    if body and field in body:
        raw = body[field]
    else:
        raw = query_value
    if raw is None:
        raise bad_request(f"Provide '{field}' either in the JSON body or as a query parameter.")
    if not isinstance(raw, (int, float)) or isinstance(raw, bool):
        raise bad_request(f"Field '{field}' must be a number.")
    return float(raw)


@router.post("/storm", status_code=202, summary="Raise or lower the storm intensity")
def set_storm(
    body: dict[str, Any] | None = None,
    intensity: float | None = Query(None, description="0 = clear, 1 = full dust storm."),
) -> Any:
    """Demo knob: pushes wind and dust immediately rather than waiting for the drift.

    Body `{"intensity": 0.8}` or query `?intensity=0.8` — both accepted.
    """
    value = _number(body, "intensity", intensity)
    if not 0 <= value <= 1:
        raise bad_request("Field 'intensity' must be between 0 and 1.")

    engine.weather.storm_intensity = value
    engine.weather.wind_speed = max(engine.weather.wind_speed, 14 + 20 * value)
    engine.weather.dust = max(engine.weather.dust, 180 + 900 * value)
    engine._persist_state()
    return {
        "storm_intensity": value,
        "wind_speed_mps": round(engine.weather.wind_speed, 1),
        "dust_concentration": round(engine.weather.dust),
        "updated_at": to_iso(utcnow()),
    }


@router.post("/heat", status_code=202, summary="Raise or lower the ambient heat")
def set_heat(
    body: dict[str, Any] | None = None,
    offset_c: float | None = Query(None, description="°C added to the diurnal curve."),
) -> Any:
    value = _number(body, "offset_c", offset_c)
    if not -15 <= value <= 20:
        raise bad_request("Field 'offset_c' must be between -15 and 20.")

    engine.weather.heat_offset = value
    engine._persist_state()
    return {
        "heat_offset_c": value,
        "air_temperature_c": engine.weather.sample(utcnow())["air_temperature"],
        "updated_at": to_iso(utcnow()),
    }


