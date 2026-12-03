"""Simulation control endpoints (/system/*).

Backend liveness lives here rather than under /health, which is reserved for the
explorer's health (API_SPEC.md §15). These endpoints drive the simulator: scenario
switch, speed, and direct knobs for heat and storm intensity.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query

from app.services.errors import bad_request, not_found
from app.services.store import store
from app.services.timeutil import to_iso, utcnow
from app.simulation.engine import GPS_TICK_SECONDS, TICK_SECONDS, engine

router = APIRouter(prefix="/system", tags=["system"])

AVAILABLE_SCENARIOS = ("normal", "heatstroke", "storm")
MAX_SPEED = 60.0
STREAMS = ("environment", "health", "location", "camp", "robot")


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

    engine.set_scenario(scenario)
    return store.get("system/scenario")


@router.get("/speed", summary="Current simulation speed")
def get_speed() -> Any:
    return {
        "speed": engine.speed,
        "tick_seconds": TICK_SECONDS,
        "gps_tick_seconds": GPS_TICK_SECONDS,
    }


@router.patch("/speed", summary="Change simulation speed")
def set_speed(body: dict[str, Any]) -> Any:
    engine.set_speed(_validate_speed(body.get("speed")))
    return {
        "speed": engine.speed,
        "tick_seconds": TICK_SECONDS,
        "gps_tick_seconds": GPS_TICK_SECONDS,
    }


@router.post("/storm", status_code=202, summary="Raise or lower the storm intensity")
def set_storm(
    intensity: float = Query(..., ge=0, le=1, description="0 = clear, 1 = full dust storm."),
) -> Any:
    """Demo knob: pushes wind and dust immediately rather than waiting for the drift."""
    engine.weather.storm_intensity = intensity
    engine.weather.wind_speed = max(engine.weather.wind_speed, 14 + 20 * intensity)
    engine.weather.dust = max(engine.weather.dust, 180 + 900 * intensity)
    engine._persist_state()
    return {
        "storm_intensity": intensity,
        "wind_speed_mps": round(engine.weather.wind_speed, 1),
        "dust_concentration": round(engine.weather.dust),
        "updated_at": to_iso(utcnow()),
    }


@router.post("/heat", status_code=202, summary="Raise or lower the ambient heat")
def set_heat(
    offset_c: float = Query(..., ge=-15, le=20, description="°C added to the diurnal curve."),
) -> Any:
    engine.weather.heat_offset = offset_c
    engine._persist_state()
    return {
        "heat_offset_c": offset_c,
        "air_temperature_c": engine.weather.sample(utcnow())["air_temperature"],
        "updated_at": to_iso(utcnow()),
    }


@router.post("/engine/start", status_code=202, summary="Start the simulation engine")
async def start_engine() -> Any:
    await engine.start()
    return {"engine_running": engine.running, "scenario": engine.scenario.name}


@router.post("/engine/stop", status_code=202, summary="Stop the simulation engine")
async def stop_engine() -> Any:
    await engine.stop()
    return {"engine_running": engine.running, "scenario": engine.scenario.name}


@router.get("/samples/{stream}", summary="Number of samples held by a stream")
def get_sample_count(stream: str) -> Any:
    if stream not in STREAMS:
        raise not_found("stream", stream)
    return {"stream": stream, "samples": store.count_samples(stream)}
