"""Simulation scenarios available through POST /api/v1/system/scenario."""

from __future__ import annotations

from typing import Any

from app.simulation.scenarios.heatstroke import HeatstrokeScenario
from app.simulation.scenarios.normal import NormalScenario
from app.simulation.scenarios.storm import StormScenario

SCENARIOS: dict[str, Any] = {
    NormalScenario.name: NormalScenario(),
    HeatstrokeScenario.name: HeatstrokeScenario(),
    StormScenario.name: StormScenario(),
}

DEFAULT_SCENARIO = NormalScenario.name


def get_scenario(name: str):
    return SCENARIOS.get(name)


def available() -> list[str]:
    return list(SCENARIOS)
