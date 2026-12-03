"""Explorer health monitor simulator.

Heart rate follows the current activity and the heat load, then relaxes back with
inertia. The heat stroke scenario raises ``distress``, pushing the vitals into the
critical range so the alert engine and the vigilance endpoint react.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from datetime import datetime

from app.services.series import STREAMS
from app.services.timeutil import to_iso

ACTIVITY_HEART_RATE = {
    "resting": 72,
    "walking": 108,
    "heavy_lifting": 138,
    "driving": 84,
    "sleeping": 58,
    "unknown": 80,
}


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def metric_status(metric: str, value: float) -> str:
    if metric == "heart_rate":
        if value >= 155:
            return "critical_high"
        if value >= 140:
            return "high"
        if value <= 48:
            return "low"
    elif metric == "spo2":
        if value < 90:
            return "critical_low"
        if value < 94:
            return "low"
    elif metric == "body_temperature":
        if value >= 39.5:
            return "critical_high"
        if value >= 37.8:
            return "high"
    elif metric == "hydration":
        if value < 55:
            return "critical_low"
        if value < 75:
            return "low"
    elif metric == "fatigue_index" and value >= 60:
        return "high"
    elif metric == "respiration_rate" and value >= 26:
        return "high"
    elif metric == "hrv" and value < 25:
        return "low"
    return "normal"


@dataclass
class HealthSimulator:
    activity: str = "walking"
    heart_rate: float = field(default=108.0)
    spo2: float = field(default=97.0)
    body_temperature: float = field(default=37.4)
    respiration: float = field(default=19.0)
    hrv: float = field(default=38.0)
    hydration: float = field(default=78.0)
    fatigue: float = field(default=34.0)
    stress: float = 0.0  # 0..1, driven by the scenario
    distress: bool = False

    def sample(self, now: datetime, air_temperature: float) -> dict[str, float]:
        if self.distress:
            target_heart = 168 + 6 * self.stress
            target_temp = 39.6 + 0.4 * self.stress
        else:
            base = ACTIVITY_HEART_RATE.get(self.activity, 80)
            target_heart = base + max(0.0, air_temperature - 30) * 1.6 + 10 * self.stress
            target_temp = 37.1 + max(0.0, air_temperature - 32) * 0.06 + 0.7 * self.stress

        self.heart_rate = _clamp(
            self.heart_rate + (target_heart - self.heart_rate) * 0.25 + random.gauss(0, 2.5),
            45,
            190,
        )
        self.body_temperature = _clamp(
            self.body_temperature + (target_temp - self.body_temperature) * 0.15 + random.gauss(0, 0.05),
            36.0,
            41.0,
        )
        self.spo2 = _clamp(self.spo2 - (0.25 if self.distress else 0.0) + random.gauss(0, 0.3), 85, 100)
        self.respiration = _clamp(
            self.respiration + (self.heart_rate / 7.5 - self.respiration) * 0.2 + random.gauss(0, 0.4),
            10,
            34,
        )
        self.hrv = _clamp(self.hrv + (110 - self.heart_rate) * 0.12 + random.gauss(0, 1.5), 8, 90)
        self.hydration = _clamp(
            self.hydration - 0.06 - 0.02 * max(0.0, air_temperature - 30) + random.gauss(0, 0.05),
            30,
            100,
        )
        self.fatigue = _clamp(self.fatigue + (100 - self.hydration) * 0.01 + random.gauss(0, 0.2), 0, 100)

        return {
            "heart_rate": round(self.heart_rate),
            "spo2": round(self.spo2, 1),
            "body_temperature": round(self.body_temperature, 2),
            "respiration_rate": round(self.respiration, 1),
            "hrv": round(self.hrv, 1),
            "hydration": round(self.hydration, 1),
            "fatigue_index": round(self.fatigue, 1),
        }

    def rehydrate(self, litres: float = 0.5) -> None:
        """A check-in or the 'drink water' recommendation restores hydration."""
        self.hydration = _clamp(self.hydration + litres * 12, 30, 100)
        self.fatigue = _clamp(self.fatigue - litres * 8, 0, 100)

    def level(self, values: dict[str, float]) -> str:
        if self.distress:
            return "critical"
        if values["heart_rate"] >= 140 or values["body_temperature"] >= 38.2 or values["hydration"] < 65:
            return "elevated"
        return "nominal"

    def current_payload(self, now: datetime, values: dict[str, float]) -> dict:
        stamp = to_iso(now)
        return {
            "timestamp": stamp,
            "source_device_id": "dev-hm-01",
            "level": self.level(values),
            "activity": self.activity,
            "measurements": [
                {
                    "metric": metric,
                    "value": value,
                    "unit": STREAMS["health"][metric],
                    "timestamp": stamp,
                    "quality": "ok",
                    "status": metric_status(metric, value),
                }
                for metric, value in values.items()
            ],
        }

    def status_payload(self, now: datetime, values: dict[str, float]) -> dict:
        stamp = to_iso(now)
        flags = [
            {
                "metric": metric,
                "status": metric_status(metric, value),
                "value": value,
                "unit": STREAMS["health"][metric],
                "since": stamp,
                "threshold": threshold,
            }
            for metric, value, threshold in (
                ("heart_rate", values["heart_rate"], 150),
                ("body_temperature", values["body_temperature"], 37.8),
                ("hydration", values["hydration"], 75),
            )
            if metric_status(metric, value) != "normal"
        ]

        if self.distress:
            level = "critical"
            summary = "Heat stroke risk: heart rate and body temperature are in the critical range."
            recommendations = [
                "Stop immediately and rest in the shade.",
                "Drink water in small sips.",
                "Order the assistant mule to return to camp.",
                "Send a status report to Star Command.",
            ]
        elif flags:
            level = "elevated"
            summary = "Heart rate and body temperature are above the safe range for this activity."
            recommendations = [
                "Stop and rest in the shade for 10 minutes.",
                "Drink 500 ml of water.",
                "Re-check vitals after 10 minutes.",
            ]
        else:
            level = "nominal"
            summary = "Vitals within the safe range for the current activity."
            recommendations = []

        return {
            "timestamp": stamp,
            "level": level,
            "summary": summary,
            "flags": flags,
            "recommendations": recommendations,
            "related_alert_ids": [],
        }
