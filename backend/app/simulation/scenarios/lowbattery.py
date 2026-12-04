"""Low battery scenario: the transport mule runs its battery down to a critical level.

The battery is *not* a frozen value: the engine rewrites the device battery from
``MuleSimulator.battery`` every tick, so the scenario drains the simulator itself
and the normal draining continues. The camp bank is pushed down as well, which is
what the readiness checks read.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class LowBatteryScenario:
    name: str = "low-battery"
    label: str = "Low battery"
    description: str = "The QrX16 mule battery is critical. Return-to-dock engaged."

    storm_intensity: float = 0.0
    heat_offset: float = 1.0
    health_stress: float = 0.2
    distress: bool = False
    explorer_stuck: bool = False
    wildlife_probability: float = 0.0
    alert_frequency: float = 0.0

    mule_battery: float = 9.0
    camp_battery_percent: float = 41.0

    def apply(self, engine) -> None:
        engine.weather.storm_intensity = self.storm_intensity
        engine.weather.heat_offset = self.heat_offset
        engine.health.stress = self.health_stress
        engine.health.distress = self.distress
        engine.gps.stuck = self.explorer_stuck
        engine.mule.battery = self.mule_battery
        engine.camp.battery_percent = self.camp_battery_percent

    def on_enter(self, engine) -> None:
        engine.emit_event(
            "scenario_changed",
            "Low battery scenario: the mule cannot keep following much longer.",
            severity="info",
            category="system",
        )
        engine.raise_alert(
            rule="scenario:low-battery",
            category="device",
            severity="warning",
            title="Rover battery critical",
            message="QrX16 battery at 9%. Return-to-dock engaged, patrol paused.",
            position=engine.mule_position(),
            data={"battery_percent": self.mule_battery, "robot_id": "dev-robot-01"},
        )
        engine.report_to_hq("QrX16 battery critical. Return-to-dock engaged.")

    def on_exit(self, engine) -> None:
        engine.resolve_alert("scenario:low-battery")
