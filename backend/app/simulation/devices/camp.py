"""Camp infrastructure simulator: water reserves, solar and wind production.

Consumption is the explorer's daily draw spread over the day; production follows
the sun (solar) and the weather station wind speed (turbine). The battery
integrates production minus consumption.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from datetime import datetime

from app.services.timeutil import to_iso
from app.simulation.devices.weather import diurnal, sun_elevation

TANK_CAPACITY_L = 260.0
BATTERY_CAPACITY_WH = 4800.0
# Daily consumption spread evenly: 28 L/day -> L/s
WATER_DRAW_LPS = 28 / 86400
# 410 W average consumption.
LOAD_BASELINE_W = 410.0


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


@dataclass
class CampSimulator:
    water_l: float = field(default=148.0)
    battery_percent: float = field(default=74.0)
    solar_output_w: float = field(default=0.0)
    wind_output_w: float = field(default=0.0)
    consumption_w: float = field(default=LOAD_BASELINE_W)
    storm_intensity: float = 0.0

    def tick(self, now: datetime, elapsed_s: float, wind_speed: float) -> None:
        # Water: slow drain, faster consumption when the explorer is back and cooking.
        self.water_l = _clamp(
            self.water_l - WATER_DRAW_LPS * elapsed_s + random.gauss(0, 0.01),
            0,
            TANK_CAPACITY_L,
        )

        # Solar: follows the sun, zero at night, cut by dust.
        self.solar_output_w = _clamp(
            900 * sun_elevation(now) * (1 - 0.55 * self.storm_intensity) * (0.85 + random.gauss(0, 0.03)),
            0,
            940,
        )
        # Wind turbine: cubic-ish response, capped at the 300 W rated power.
        rated = 300.0
        self.wind_output_w = _clamp(
            rated * ((wind_speed / 12.0) ** 3) * (0.9 + random.gauss(0, 0.04)),
            0,
            rated,
        )
        self.consumption_w = _clamp(
            LOAD_BASELINE_W + random.gauss(0, 15),
            200,
            900,
        )

        net_w = self.solar_output_w + self.wind_output_w - self.consumption_w
        delta_wh = net_w * elapsed_s / 3600
        self.battery_percent = _clamp(
            self.battery_percent + delta_wh / BATTERY_CAPACITY_WH * 100,
            0,
            100,
        )

    def sample(self, now: datetime) -> dict[str, float]:
        return {
            "water_level_l": round(self.water_l, 1),
            "battery_percent": round(self.battery_percent, 1),
            "solar_output_w": round(self.solar_output_w),
            "wind_output_w": round(self.wind_output_w),
            "consumption_w": round(self.consumption_w),
        }

    def energy_payload(self, now: datetime, values: dict[str, float]) -> dict:
        stamp = to_iso(now)
        level_wh = BATTERY_CAPACITY_WH * values["battery_percent"] / 100
        production = values["solar_output_w"] + values["wind_output_w"]
        autonomy = level_wh / values["consumption_w"] if values["consumption_w"] else 0
        return {
            "timestamp": stamp,
            "source_device_id": "dev-camp-02",
            "battery": {
                "capacity_wh": BATTERY_CAPACITY_WH,
                "level_wh": round(level_wh),
                "percent": round(values["battery_percent"], 1),
                "status": "low" if values["battery_percent"] < 30 else "nominal",
            },
            "solar": {
                "output_w": round(values["solar_output_w"]),
                "daily_yield_wh": round(values["solar_output_w"] * max(diurnal(now), 0.05) * 6),
                "array_efficiency_percent": 71,
                "status": "nominal" if values["solar_output_w"] > 50 else "offline",
            },
            "wind": {
                "output_w": round(values["wind_output_w"]),
                "daily_yield_wh": round(values["wind_output_w"] * 8),
                "rotor_rpm": round(values["wind_output_w"] * 0.55),
                "wind_speed_mps": None,
                "status": "nominal" if values["wind_output_w"] > 20 else "low",
            },
            "production_total_w": round(production),
            "consumption": {"current_w": round(values["consumption_w"]), "daily_use_wh": 2960},
            "autonomy_hours": round(autonomy, 1),
            "alerts": [],
            "status": "low" if values["battery_percent"] < 30 else "nominal",
        }

    def water_payload(self, now: datetime, values: dict[str, float]) -> dict:
        stamp = to_iso(now)
        percent = round(values["water_level_l"] / TANK_CAPACITY_L * 100)
        remaining_days = round(values["water_level_l"] / 28, 1)
        return {
            "timestamp": stamp,
            "source_device_id": "dev-camp-01",
            "tanks": [
                {
                    "id": "tank-01",
                    "name": "Main tank",
                    "capacity_l": 200,
                    "level_l": round(min(200.0, values["water_level_l"])),
                    "percent": round(min(100.0, values["water_level_l"] / 200 * 100)),
                    "status": "low" if values["water_level_l"] < 80 else "nominal",
                },
                {
                    "id": "tank-02",
                    "name": "Jerrycans",
                    "capacity_l": 60,
                    "level_l": round(max(0.0, values["water_level_l"] - 200)),
                    "percent": round(max(0.0, (values["water_level_l"] - 200) / 60 * 100)),
                    "status": "low" if values["water_level_l"] - 200 < 20 else "nominal",
                },
            ],
            "total_reserve_l": round(values["water_level_l"], 1),
            "daily_consumption_l": 28,
            "days_remaining": remaining_days,
            "quality": {"potable": True, "tds_ppm": 340, "status": "ok"},
            "status": "critical" if percent < 25 else "low" if percent < 60 else "nominal",
        }
