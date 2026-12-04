"""Snake detection scenario: the perimeter patrol finds an animal next to camp.

This is the wildlife case from the subject. The sighting is raised immediately
rather than waiting for the patrol dice roll, and the animal then keeps moving so
its alert track can be drawn on the map.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class SnakeDetectionScenario:
    name: str = "snake-detection"
    label: str = "Snake detection"
    description: str = "The CH2019 perimeter patrol detects a snake moving near the camp."

    storm_intensity: float = 0.0
    heat_offset: float = 0.0
    health_stress: float = 0.1
    distress: bool = False
    explorer_stuck: bool = False
    # No dice roll needed: on_enter raises the sighting itself.
    wildlife_probability: float = 0.0
    alert_frequency: float = 0.0

    def apply(self, engine) -> None:
        engine.weather.storm_intensity = self.storm_intensity
        engine.weather.heat_offset = self.heat_offset
        engine.health.stress = self.health_stress
        engine.health.distress = self.distress
        engine.gps.stuck = self.explorer_stuck

    def on_enter(self, engine) -> None:
        engine.emit_event(
            "scenario_changed",
            "Snake detection scenario: the perimeter patrol is holding position.",
            severity="info",
            category="system",
        )
        engine.force_wildlife("snake")
        engine.report_to_hq("Wildlife contact near the camp. Perimeter patrol holding position.")

    def on_exit(self, engine) -> None:
        # The animal is resolved by distance (``_advance_tracked_wildlife``), not
        # by the scenario, so there is nothing to unwind here.
        pass
