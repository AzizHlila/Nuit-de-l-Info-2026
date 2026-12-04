"""Dust storm scenario: wind and dust spike, visibility drops.

The explorer seeks shelter (movement stops), the turbine saturates then trips, and
the patrol keeps detecting wildlife pushed towards the camp.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class StormScenario:
    name: str = "storm"
    label: str = "Dust storm"
    description: str = "Wind gusts above 30 m/s, dust concentration above 1000 µg/m³, visibility drops."

    storm_intensity: float = 1.0
    heat_offset: float = -4.0
    health_stress: float = 0.3
    distress: bool = False
    explorer_stuck: bool = True  # sheltering in place
    wildlife_probability: float = 0.05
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
            "Dust storm scenario: seek shelter until the wind drops.",
            severity="info",
            category="system",
        )
        engine.raise_alert(
            rule="scenario:storm",
            category="environment",
            severity="critical",
            title="Dust storm incoming",
            message="Wind gusts forecast above 30 m/s. Seek shelter immediately.",
            position=engine.weather.storm_position(),
            data={"wind_gust": None, "unit": "m/s"},
        )
        engine.report_to_hq("Dust storm. Explorer sheltering in place.")

    def on_exit(self, engine) -> None:
        engine.resolve_alert("scenario:storm")
