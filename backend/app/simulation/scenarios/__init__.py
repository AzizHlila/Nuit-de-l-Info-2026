"""Simulation scenarios available through POST /api/v1/system/scenario.

The names match the scenario buttons the frontend exposes so a click can be
forwarded straight to the API.
"""

from __future__ import annotations

from typing import Any

from app.simulation.scenarios.heatstroke import HeatstrokeScenario
from app.simulation.scenarios.inactivity import InactivityScenario
from app.simulation.scenarios.lowbattery import LowBatteryScenario
from app.simulation.scenarios.normal import NormalScenario
from app.simulation.scenarios.snake import SnakeDetectionScenario
from app.simulation.scenarios.storm import StormScenario

SCENARIOS: dict[str, Any] = {
    NormalScenario.name: NormalScenario(),
    HeatstrokeScenario.name: HeatstrokeScenario(),
    StormScenario.name: StormScenario(),
    SnakeDetectionScenario.name: SnakeDetectionScenario(),
    LowBatteryScenario.name: LowBatteryScenario(),
    InactivityScenario.name: InactivityScenario(),
}

# Alias kept so a client that still sends the old id keeps working.
ALIASES = {"extreme-heat": HeatstrokeScenario.name}

DEFAULT_SCENARIO = NormalScenario.name


def get_scenario(name: str):
    return SCENARIOS.get(ALIASES.get(name, name))


def available() -> list[str]:
    return list(SCENARIOS)


def available_with_aliases() -> list[str]:
    return [*SCENARIOS, *ALIASES]
