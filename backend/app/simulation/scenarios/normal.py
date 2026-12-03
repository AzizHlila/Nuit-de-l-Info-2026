"""Normal expedition: stable conditions, no emergency events.

The explorer walks the route, the camp systems cyclically drift, and only slow
threshold crossings produce alerts.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class NormalScenario:
    name: str = "normal"
    label: str = "Normal expedition"
    description: str = "Stable conditions. Gradual value changes, no emergency events."

    storm_intensity: float = 0.0
    heat_offset: float = 0.0
    health_stress: float = 0.0
    distress: bool = False
    explorer_stuck: bool = False
    # Probability per tick of the patrol detecting wildlife.
    wildlife_probability: float = 0.01
    # Probability per tick of a gust alert.
    alert_frequency: float = 0.02

    def apply(self, engine) -> None:
        engine.weather.storm_intensity = self.storm_intensity
        engine.weather.heat_offset = self.heat_offset
        engine.health.stress = self.health_stress
        engine.health.distress = self.distress
        engine.gps.stuck = self.explorer_stuck

    def on_enter(self, engine) -> None:
        engine.emit_event(
            "scenario_changed",
            f"Scenario switched to '{self.name}': {self.description}",
            severity="info",
            category="system",
        )

    def on_exit(self, engine) -> None:
        # Nothing to unwind: apply() resets every knob on the next scenario.
        pass
