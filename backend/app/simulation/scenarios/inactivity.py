"""Explorer inactivity scenario.

The subject's core risk: nobody notices that the lone explorer has stopped moving.
The GPS is pinned (``explorer_stuck``) and the last movement is backdated, so the
vigilance endpoint climbs to ``critical`` within its own window and escalates to
Star Command, exactly as it would in a real silence.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta

from app.services.store import store
from app.services.timeutil import to_iso, utcnow


@dataclass(frozen=True)
class InactivityScenario:
    name: str = "inactivity"
    label: str = "Explorer inactivity"
    description: str = "No detected movement. Check-in requested, escalated to the HQ duty officer."

    storm_intensity: float = 0.0
    heat_offset: float = 1.5
    health_stress: float = 0.4
    distress: bool = False
    explorer_stuck: bool = True
    wildlife_probability: float = 0.0
    alert_frequency: float = 0.0

    # Minutes of silence to fake on entry (frontend copy says 47).
    inactive_minutes: int = 47

    def apply(self, engine) -> None:
        engine.weather.storm_intensity = self.storm_intensity
        engine.weather.heat_offset = self.heat_offset
        engine.health.stress = self.health_stress
        engine.health.distress = self.distress
        engine.gps.stuck = self.explorer_stuck
        engine.health.activity = "resting"

    def on_enter(self, engine) -> None:
        engine.emit_event(
            "scenario_changed",
            "Inactivity scenario: movement stopped, check-in requested.",
            severity="info",
            category="system",
        )
        # Backdate both clocks so the vigilance rules see a long silence now
        # instead of waiting out the interval in real time. The check-in has to be
        # older than the interval for the level to reach `critical`; a missing
        # check-in alone only reads as `elevated`.
        now = utcnow()
        last_movement = to_iso(now - timedelta(minutes=self.inactive_minutes))
        vigilance = store.get("health/vigilance") or {}
        interval = vigilance.get("checkin_interval_minutes", 60)
        last_checkin = to_iso(now - timedelta(minutes=max(interval + 1, self.inactive_minutes)))
        vigilance.update({"last_movement_at": last_movement, "last_checkin_at": last_checkin})
        store.set("health/vigilance", vigilance)

        engine.raise_alert(
            rule="scenario:inactivity",
            category="health",
            severity="critical",
            title="Explorer inactivity",
            message=(
                f"No detected movement for {self.inactive_minutes} minutes. "
                "Check-in requested and escalated to the HQ duty officer."
            ),
            position=engine.explorer_position(),
            data={"minutes_inactive": self.inactive_minutes},
        )
        engine.report_to_hq("Explorer inactivity. HQ duty officer notified.")

    def on_exit(self, engine) -> None:
        engine.health.activity = "walking"
        engine.resolve_alert("scenario:inactivity")
