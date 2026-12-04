"""Heat stroke scenario: the explorer overheats and stops responding correctly.

Ramps the heat and pushes the health simulator into distress, raises the vigilance
level, and emits a critical alert once the condition is established.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class HeatstrokeScenario:
    name: str = "heatstroke"
    label: str = "Heat stroke"
    description: str = "Ambient heat peaks, the explorer's vitals enter the critical range."

    storm_intensity: float = 0.0
    heat_offset: float = 6.0
    health_stress: float = 1.0
    distress: bool = True
    explorer_stuck: bool = True
    wildlife_probability: float = 0.0
    alert_frequency: float = 0.0

    def apply(self, engine) -> None:
        engine.weather.storm_intensity = self.storm_intensity
        engine.weather.heat_offset = self.heat_offset
        engine.health.stress = self.health_stress
        engine.health.distress = self.distress
        engine.gps.stuck = self.explorer_stuck
        # Stop walking: the explorer has to sit down.
        engine.health.activity = "resting"

    def on_enter(self, engine) -> None:
        engine.emit_event(
            "scenario_changed",
            "Heat stroke scenario: +6 °C ambient, vitals in the critical range.",
            severity="info",
            category="system",
        )
        engine.raise_alert(
            rule="scenario:heatstroke",
            category="health",
            severity="critical",
            title="Heat stroke risk",
            message="Ambient heat is extreme and the explorer's vitals are in the critical range.",
            position=engine.explorer_position(),
            data={"air_temperature": None, "body_temperature": None},
        )
        engine.report_to_hq("Heat stroke risk. Explorer asked to stop and hydrate.")

    def on_exit(self, engine) -> None:
        engine.health.activity = "walking"
        engine.health.distress = False
        engine.resolve_alert("scenario:heatstroke")
