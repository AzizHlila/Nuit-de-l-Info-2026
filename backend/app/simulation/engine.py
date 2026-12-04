"""Simulation engine.

One asyncio task ticks every ``tick_seconds`` (default 5 s) and, for each device
simulator:

1. advances the device state by ``tick_seconds × speed`` simulated seconds,
2. writes the *current* payload to the store (``environment/current``, …), so REST
   clients always read a fresh snapshot,
3. appends a *sample* to the stream collection (``env_samples``, …), building the
   synthetic history that ``/history`` endpoints read,
4. evaluates alert rules and creates/resolves alerts as facts change.

GPS is written on a slower cadence (default 10 s) because a walking explorer does
not need a 5 s position history.

Everything goes through ``app.services.store.store`` so the same code writes to
MongoDB or to the in-memory fallback.
"""

from __future__ import annotations

import asyncio
import logging
import math
import os
import random
from datetime import datetime

from app.services.store import store
from app.services.timeutil import parse_iso, to_iso, utcnow
from app.simulation import geo
from app.simulation.devices.camp import CampSimulator
from app.simulation.devices.gps import GpsSimulator
from app.simulation.devices.health import HealthSimulator
from app.simulation.devices.robot import MuleSimulator, PatrolSimulator
from app.simulation.devices.weather import WeatherSimulator
from app.simulation.scenarios import DEFAULT_SCENARIO, available, get_scenario
from app.simulation.scenarios.heatstroke import HeatstrokeScenario
from app.simulation.scenarios.storm import StormScenario

logger = logging.getLogger(__name__)

TICK_SECONDS = float(os.getenv("SIM_TICK_SECONDS", "5"))
GPS_TICK_SECONDS = float(os.getenv("SIM_GPS_TICK_SECONDS", "10"))


class SimulationEngine:
    def __init__(self) -> None:
        self.weather = WeatherSimulator()
        self.health = HealthSimulator()
        self.gps = GpsSimulator()
        self.patrol = PatrolSimulator()
        self.mule = MuleSimulator()
        self.camp = CampSimulator()

        self.speed = 1.0
        self.scenario = get_scenario(DEFAULT_SCENARIO)
        self.running = False
        self.started_at: datetime | None = None
        self.tick_count = 0
        self.gps_samples = 0

        self._task: asyncio.Task | None = None
        self._active_alerts: dict[str, str] = {}  # rule key -> alert id
        self._wildlife_tracks: dict[str, dict] = {}  # rule -> moving track
        self._pending_reports: set[str] = set()

    # ------------------------------------------------------------ lifecycle

    async def start(self) -> None:
        if self.running:
            return
        self.scenario.apply(self)
        self.scenario.on_enter(self)
        self.running = True
        self.started_at = utcnow()
        self._task = asyncio.create_task(self._run(), name="simulation-engine")
        self._persist_state()
        logger.info(
            "Simulation engine started (tick=%ss, gps=%ss, speed=%s, scenario=%s)",
            TICK_SECONDS,
            GPS_TICK_SECONDS,
            self.speed,
            self.scenario.name,
        )

    async def stop(self) -> None:
        self.running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        self._persist_state()
        logger.info("Simulation engine stopped")

    async def _run(self) -> None:
        gps_accumulator = 0.0
        while self.running:
            try:
                await self.tick(TICK_SECONDS)
                gps_accumulator += TICK_SECONDS
                if gps_accumulator >= GPS_TICK_SECONDS:
                    gps_accumulator = 0.0
                    await self.tick_gps()
            except asyncio.CancelledError:
                raise
            except Exception:  # keep the demo alive even if one tick fails
                logger.exception("Simulation tick failed")
            await asyncio.sleep(TICK_SECONDS)

    # ------------------------------------------------------------ control

    def set_scenario(self, name: str) -> None:
        scenario = get_scenario(name)
        if scenario is None:
            raise ValueError(f"Unknown scenario: {name}")
        old, self.scenario = self.scenario, scenario
        old.on_exit(self)
        self.scenario.apply(self)
        self.scenario.on_enter(self)
        self._persist_state()

    def set_speed(self, speed: float) -> None:
        self.speed = float(speed)
        self._persist_state()

    def order_rescue(self, target: str) -> dict:
        self.mule.order_return(target)
        self.raise_alert(
            rule="rescue",
            category="device",
            severity="warning",
            title="Assistant mule recalled",
            message=f"Return to {target} ordered.",
            position=self.mule_position(),
            data={"target": target, "robot_id": "dev-robot-01"},
        )
        return {
            "robot_id": "dev-robot-01",
            "state": "returning",
            "target": target,
            "ordered_at": to_iso(utcnow()),
        }

    def checkin(self, kind: str) -> dict:
        """An explorer check-in rehydrates and relaxes the vigilance pressure."""
        self.health.rehydrate(0.6 if kind == "ok" else 0.2)
        now = utcnow()
        vigilance = store.get("health/vigilance") or {}
        vigilance.update(
            {
                "timestamp": to_iso(now),
                "level": "nominal" if kind == "ok" else "critical",
                "consciousness_confirmed": True,
                "last_checkin_at": to_iso(now),
                "minutes_since_checkin": 0,
                "summary": "Explorer confirmed OK." if kind == "ok" else "Explorer requested help.",
            }
        )
        store.set("health/vigilance", vigilance)

        if kind == "help":
            self.raise_alert(
                rule="checkin_help",
                category="health",
                severity="critical",
                title="Explorer requested help",
                message="The explorer pressed 'help' on the vigilance check-in.",
                position=self.explorer_position(),
                data={"kind": "help"},
            )
            self.report_to_hq("Explorer requested help.")
        return vigilance

    # ------------------------------------------------------------ tick

    async def tick(self, elapsed_s: float) -> None:
        now = utcnow()
        dt = elapsed_s * self.speed
        self.tick_count += 1

        env_values = self.weather.sample(now)
        health_values = self.health.sample(now, env_values["air_temperature"])

        self.gps.advance(dt)
        self.mule.follow(self.gps.lat, self.gps.lon, dt)
        self.patrol.patrol(dt)
        # The camp reads the storm to cut solar output, so keep the two in sync.
        self.camp.storm_intensity = self.weather.storm_intensity
        self.camp.tick(now, dt, env_values["wind_speed"])
        self.weather.advance_storm(dt)

        camp_values = self.camp.sample(now)
        mule_values = self.mule.sample(now)
        patrol_values = self.patrol.sample(now)

        # --- snapshots read by the REST endpoints
        store.set("environment/current", self.weather.current_payload(now, env_values))
        store.set("health/current", self.health.current_payload(now, health_values))
        store.set("health/status", self.health.status_payload(now, health_values))
        store.set("camp/energy", self.camp.energy_payload(now, camp_values))
        store.set("camp/water", self.camp.water_payload(now, camp_values))
        self._persist_robots(now, mule_values, patrol_values)
        self._persist_vigilance(now, health_values)

        # --- samples for /history
        store.append_sample("environment", now, env_values)
        store.append_sample("health", now, health_values)
        store.append_sample("camp", now, camp_values)
        store.append_sample("robot", now, mule_values)

        self._evaluate_alerts(now, env_values, health_values)
        self._flush_hq_reports(now)
        self._persist_state()

    async def tick_gps(self) -> None:
        now = utcnow()
        values = self.gps.sample(now)
        self.gps_samples += 1
        store.set("location/current", self.gps.current_payload(now, values))
        store.append_sample("location", now, values)
        self._append_robot_positions(now)
        self._persist_route_progress()

    def _append_robot_positions(self, now: datetime) -> None:
        """Both robots' trails, sampled at the same 10 s cadence as the explorer."""
        for robot_id, lat, lon, battery, heading in (
            ("dev-robot-01", self.mule.lat, self.mule.lon, self.mule.battery, self.gps.heading),
            ("dev-robot-02", self.patrol.lat, self.patrol.lon, self.patrol.battery, self.patrol.angle_deg),
        ):
            store.append_sample(
                "robot_location",
                now,
                {
                    "lat": lat,
                    "lon": lon,
                    "altitude_m": 611.0 if robot_id == "dev-robot-01" else 607.5,
                    "heading_deg": round(heading, 1),
                    "distance_to_camp_m": geo.distance_to_camp(lat, lon),
                    "battery_percent": round(battery, 1),
                },
                subject=robot_id,
            )

    # ------------------------------------------------------------ persistence

    def _persist_state(self) -> None:
        store.set(
            "system/health",
            {
                "status": "ok",
                "simulation": "running" if self.running else "stopped",
                "scenario": self.scenario.name,
                "speed": self.speed,
                "tick_seconds": TICK_SECONDS,
                "gps_tick_seconds": GPS_TICK_SECONDS,
                "ticks": self.tick_count,
                "gps_samples": self.gps_samples,
                "started_at": to_iso(self.started_at) if self.started_at else None,
                "updated_at": to_iso(utcnow()),
            },
        )
        store.set(
            "system/scenario",
            {
                "scenario": self.scenario.name,
                "label": self.scenario.label,
                "description": self.scenario.description,
                "speed": self.speed,
                "available_scenarios": available(),
                "updated_at": to_iso(utcnow()),
            },
        )

    def _persist_vigilance(self, now: datetime, health_values: dict[str, float]) -> None:
        payload = store.get("health/vigilance") or {}
        last_checkin = payload.get("last_checkin_at") or to_iso(now)
        minutes_since = max(0, int((now - parse_iso(last_checkin)).total_seconds() // 60))
        interval = payload.get("checkin_interval_minutes", 60)

        # Movement is what a stuck explorer stops producing, so only refresh the
        # clock while the GPS is actually advancing. Otherwise the UI would always
        # report "last movement: just now" and inactivity could never be shown.
        moving = not self.gps.stuck
        last_movement = payload.get("last_movement_at") or to_iso(now)
        minutes_since_movement = max(
            0, int((now - parse_iso(last_movement)).total_seconds() // 60)
        ) if not moving else 0

        if self.health.distress or minutes_since > interval:
            level = "critical"
        elif minutes_since > interval * 0.6 or health_values["hydration"] < 65:
            level = "elevated"
        else:
            level = "nominal"

        payload.update(
            {
                "timestamp": to_iso(now),
                "level": level,
                "consciousness_confirmed": level != "critical",
                "minutes_since_checkin": minutes_since,
                "last_movement_at": to_iso(now) if moving else last_movement,
                "minutes_since_movement": minutes_since_movement,
                "response_time_ms": int(2500 + 2500 * min(minutes_since / max(interval, 1), 2)),
                "responsiveness": (
                    "no_response"
                    if minutes_since > interval
                    else "slow" if minutes_since > interval * 0.6 else "prompt"
                ),
                "activity_level": "resting" if self.gps.stuck else "walking",
                "summary": self._vigilance_summary(level, minutes_since),
                "escalation": {
                    **payload.get("escalation", {}),
                    "auto_alert_after_minutes": int(interval * 1.5),
                    "hq_notified": level == "critical",
                },
            }
        )
        store.set("health/vigilance", payload)

    @staticmethod
    def _vigilance_summary(level: str, minutes_since: int) -> str:
        if level == "critical":
            return "No check-in within the expected window. Escalating to Star Command."
        if level == "elevated":
            return f"Last check-in {minutes_since} min ago, reaction time above the safe threshold."
        return f"Explorer confirmed OK {minutes_since} min ago."

    def _persist_robots(self, now: datetime, mule_values, patrol_values) -> None:
        robots = store.get("robots")
        if not robots:
            return
        for robot in robots["items"]:
            if robot["id"] == "dev-robot-01":
                robot["position"] = {
                    "lat": self.mule.lat,
                    "lon": self.mule.lon,
                    "altitude_m": 611.0,
                    "accuracy_m": 3.0,
                    "timestamp": to_iso(now),
                }
                robot["battery"]["level"] = round(mule_values["battery_percent"])
                robot["following_explorer"] = self.mule.mode == "follow"
                robot["distance_to_explorer_m"] = mule_values["distance_to_explorer_m"]
                robot["distance_to_camp_m"] = geo.distance_to_camp(self.mule.lat, self.mule.lon)
                robot["mode"] = self.mule.mode
                robot["last_seen"] = to_iso(now)
                robot["status"] = "degraded" if mule_values["motor_temperature"] > 70 else "online"
            elif robot["id"] == "dev-robot-02":
                robot["position"] = {
                    "lat": self.patrol.lat,
                    "lon": self.patrol.lon,
                    "altitude_m": 607.5,
                    "accuracy_m": 2.5,
                    "timestamp": to_iso(now),
                }
                robot["battery"]["level"] = round(patrol_values["battery_percent"])
                robot["distance_to_camp_m"] = geo.distance_to_camp(self.patrol.lat, self.patrol.lon)
                robot["last_seen"] = to_iso(now)
        store.set("robots", robots)

        rescue = store.get("robots/rescue") or {}
        if "dev-robot-01" in rescue:
            returning = self.mule.mode == "returning"
            rescue["dev-robot-01"].update(
                {
                    "state": "returning" if returning else "idle",
                    "target": self.mule.rescue_target,
                    "armed": returning,
                    "distance_to_target_m": (
                        geo.distance_to_camp(self.mule.lat, self.mule.lon) if returning else None
                    ),
                }
            )
            store.set("robots/rescue", rescue)

    def _persist_route_progress(self) -> None:
        route = store.get("location/route")
        if not route:
            return
        progress = round(self.gps.distance_m / geo.TOTAL_DISTANCE_M * 100)
        route["completed_distance_m"] = round(self.gps.distance_m)
        route["progress_percent"] = progress
        cumulative = 0.0
        for index, segment in enumerate(geo.SEGMENTS):
            cumulative += segment.length_m
            if self.gps.distance_m <= cumulative:
                route["current_leg_index"] = index
                break
        for waypoint in route.get("waypoints", []):
            waypoint["reached"] = progress >= {
                "wp-01": 0,
                "wp-02": 30,
                "wp-03": 55,
                "wp-04": 80,
                "wp-05": 100,
            }.get(waypoint["id"], 0)
        store.set("location/route", route)

    # ------------------------------------------------------------ alerts

    def raise_alert(
        self,
        *,
        rule: str,
        category: str,
        severity: str,
        title: str,
        message: str,
        position: dict,
        data: dict,
    ) -> str | None:
        """Create an alert unless one for the same rule is already active."""
        if rule in self._active_alerts:
            return None

        alerts = store.get("alerts") or {"items": []}
        number = max(
            (int(item["id"].split("-")[1]) for item in alerts["items"] if item["id"].startswith("alert-")),
            default=0,
        ) + 1
        now = to_iso(utcnow())
        alert = {
            "id": f"alert-{number:04d}",
            "category": category,
            "severity": severity,
            "status": "active",
            "title": title,
            "message": message,
            "source": {"type": "system", "id": "sim-engine", "name": "Simulation engine"},
            "position": position,
            "triggered_at": now,
            "acknowledged": {"at": None, "by": None, "note": None},
            "resolved_at": None,
            "data": data,
        }
        alerts["items"] = [alert, *alerts["items"]][:200]
        alerts["total"] = len(alerts["items"])
        store.set("alerts", alerts)

        timelines = store.get("alerts/timeline") or {}
        timelines[alert["id"]] = [{"event": "triggered", "at": now, "by": "system"}]
        store.set("alerts/timeline", timelines)

        self._active_alerts[rule] = alert["id"]
        return alert["id"]

    def _advance_tracked_wildlife(self, env_values: dict[str, float]) -> None:
        """Move every live wildlife alert along its bearing; resolve it if it leaves."""
        if not self._wildlife_tracks:
            return
        dt = TICK_SECONDS * self.speed
        for rule in list(self._wildlife_tracks):
            track = self._wildlife_tracks[rule]
            radians = math.radians(track["bearing_deg"])
            travel = track["speed_mps"] * dt
            track["lat"] = round(track["lat"] + travel * math.cos(radians) / geo.METERS_PER_DEGREE_LAT, 6)
            track["lon"] = round(
                track["lon"] + travel * math.sin(radians) / geo.meters_per_degree_lon(track["lat"]), 6
            )
            distance = geo.distance_to_camp(track["lat"], track["lon"])
            species = rule.split(":", 1)[1]
            self.update_alert(
                rule,
                position={
                    "lat": track["lat"],
                    "lon": track["lon"],
                    "accuracy_m": 6.0,
                    "description": "moving wildlife",
                    "distance_to_camp_m": distance,
                },
                message=(
                    f"{species.capitalize()} moving, {distance} m from camp, "
                    f"bearing {track['bearing_deg']:.0f}°."
                ),
                data={"distance_m": distance, "bearing_deg": round(track["bearing_deg"])},
            )
            if distance > 1500:
                self.resolve_alert(rule)
                self._wildlife_tracks.pop(rule, None)

    def update_alert(
        self,
        rule: str,
        *,
        position: dict | None = None,
        message: str | None = None,
        data: dict | None = None,
    ) -> None:
        """Move/refresh a still-active alert so the map pin follows the event."""
        alert_id = self._active_alerts.get(rule)
        if not alert_id:
            return
        alerts = store.get("alerts")
        now = to_iso(utcnow())
        for item in alerts["items"]:
            if item["id"] != alert_id or item["status"] != "active":
                continue
            if position is not None:
                item["position"] = position
                # `track` is the path the event followed, so the map can draw the
                # storm cell or the animal moving instead of a frozen pin.
                track = item.setdefault("track", [])
                track.append({"at": now, "lat": position["lat"], "lon": position["lon"]})
                item["track"] = track[-50:]
            if message is not None:
                item["message"] = message
            if data is not None:
                item["data"] = {**item.get("data", {}), **data}
            item["updated_at"] = now
        store.set("alerts", alerts)

    def resolve_alert(self, rule: str) -> None:
        alert_id = self._active_alerts.pop(rule, None)
        if not alert_id:
            return
        alerts = store.get("alerts")
        now = to_iso(utcnow())
        for item in alerts["items"]:
            if item["id"] == alert_id:
                item["status"] = "resolved"
                item["resolved_at"] = now
        store.set("alerts", alerts)

    def emit_event(self, kind: str, message: str, *, severity: str, category: str) -> None:
        logger.info("[%s] %s: %s", category, kind, message)

    def _evaluate_alerts(self, now: datetime, env_values, health_values) -> None:
        if health_values["body_temperature"] >= 39.0 or self.health.distress:
            self.raise_alert(
                rule="heatstroke",
                category="health",
                severity="critical",
                title="Heat stroke risk",
                message=(
                    f"Body temperature {health_values['body_temperature']} °C, "
                    f"heart rate {health_values['heart_rate']} bpm."
                ),
                position=self.explorer_position(),
                data={
                    "body_temperature": health_values["body_temperature"],
                    "heart_rate": health_values["heart_rate"],
                },
            )
        elif health_values["body_temperature"] < 38.0 and not self.health.distress:
            self.resolve_alert("heatstroke")

        # Wind and dust follow the storm *cell*, whose position moves downwind,
        # so the map pin travels with the weather rather than sitting on the camp.
        wind_active = env_values["wind_gust"] >= 30 or (
            self.weather.storm_overhead and env_values["wind_gust"] >= 24
        )
        if wind_active:
            self.raise_alert(
                rule="wind",
                category="environment",
                severity="critical",
                title="Dangerous wind gusts",
                message=(
                    f"Storm cell {self.weather.storm_position()['distance_to_camp_m']} m from camp, "
                    f"gust {env_values['wind_gust']} m/s."
                ),
                position=self.weather.storm_position(),
                data={"wind_gust": env_values["wind_gust"], "unit": "m/s"},
            )
            self.update_alert(
                "wind",
                position=self.weather.storm_position(),
                message=(
                    f"Storm cell {self.weather.storm_position()['distance_to_camp_m']} m from camp, "
                    f"gust {env_values['wind_gust']} m/s."
                ),
                data={"wind_gust": env_values["wind_gust"]},
            )
        elif env_values["wind_gust"] < 22 and not self.weather.storm_overhead:
            self.resolve_alert("wind")

        if env_values["dust_concentration"] >= 900:
            self.raise_alert(
                rule="dust",
                category="environment",
                severity="warning",
                title="Dust storm",
                message=(
                    f"Dust concentration at {env_values['dust_concentration']} µg/m³, "
                    f"cell {self.weather.storm_position()['distance_to_camp_m']} m away."
                ),
                position=self.weather.storm_position(),
                data={"dust_concentration": env_values["dust_concentration"]},
            )
            self.update_alert(
                "dust",
                position=self.weather.storm_position(),
                data={"dust_concentration": env_values["dust_concentration"]},
            )
        elif env_values["dust_concentration"] < 400:
            self.resolve_alert("dust")

        water = store.get("camp/water")
        if water and water["total_reserve_l"] < 70:
            self.raise_alert(
                rule="water",
                category="camp",
                severity="warning",
                title="Water reserve critical",
                message=f"Only {water['total_reserve_l']} L left in the tanks.",
                position={"lat": geo.CAMP[0], "lon": geo.CAMP[1], "description": "camp_center"},
                data={"total_reserve_l": water["total_reserve_l"]},
            )
        elif water and water["total_reserve_l"] >= 90:
            self.resolve_alert("water")

        # Wildlife: the animal keeps moving, so its alert track follows it.
        self._advance_tracked_wildlife(env_values)

        if self.scenario.wildlife_probability and random.random() < self.scenario.wildlife_probability:
            self.force_wildlife()

    def force_wildlife(self, species: str | None = None) -> str | None:
        """Raise a wildlife alert and start tracking the animal.

        Called by the random patrol detection and by the snake-detection scenario,
        which needs the sighting to happen as soon as it is switched on.
        """
        sighting = self.patrol.maybe_detect(1.0, species=species)
        if not sighting:
            return None
        name = sighting["species"]
        self._wildlife_tracks[f"wildlife:{name}"] = {
            "lat": sighting["lat"],
            "lon": sighting["lon"],
            "bearing_deg": float(sighting["bearing_deg"]),
            "speed_mps": round(random.uniform(0.4, 1.6), 2),
        }
        return self.raise_alert(
            rule=f"wildlife:{name}",
            category="wildlife",
            severity="warning",
            title=f"{name.capitalize()} detected near the camp",
            message=(
                f"Perimeter patrol detected a {name} "
                f"{sighting['distance_m']} m away, bearing {sighting['bearing_deg']}°."
            ),
            position={
                "lat": sighting["lat"],
                "lon": sighting["lon"],
                "accuracy_m": 6.0,
                "description": "patrol detection",
            },
            data={
                "species": name,
                "distance_m": sighting["distance_m"],
                "bearing_deg": sighting["bearing_deg"],
            },
        )

    # ------------------------------------------------------------ HQ

    def report_to_hq(self, summary: str) -> None:
        reports = store.get("hq/reports") or {
            "items": [],
            "last_id": 0,
            "reporting_interval_minutes": 60,
        }
        number = int(reports.get("last_id", 0)) + 1
        now = to_iso(utcnow())
        reports["items"] = [
            {
                "id": f"report-{number:04d}",
                "status": "queued",
                "generated_at": now,
                "sent_at": None,
                "channel": "satellite",
                "health_level": (store.get("health/status") or {}).get("level", "nominal"),
                "vigilance_level": (store.get("health/vigilance") or {}).get("level", "nominal"),
                "summary": summary,
            },
            *reports.get("items", []),
        ][:200]
        reports["last_id"] = number
        reports["total"] = len(reports["items"])
        store.set("hq/reports", reports)
        self._pending_reports.add(f"report-{number:04d}")

    def _flush_hq_reports(self, now: datetime) -> None:
        """Transmit queued reports one tick later, like a satellite pass."""
        if not self._pending_reports:
            return
        reports = store.get("hq/reports")
        for item in reports["items"]:
            if item["id"] in self._pending_reports and item["status"] == "queued":
                item["status"] = "sent"
                item["sent_at"] = to_iso(now)
        store.set("hq/reports", reports)
        self._pending_reports.clear()

    # ------------------------------------------------------------ helpers

    def explorer_position(self) -> dict:
        return {
            "lat": round(self.gps.lat, 6),
            "lon": round(self.gps.lon, 6),
            "accuracy_m": 4.5,
            "description": "explorer position",
        }

    def mule_position(self) -> dict:
        return {
            "lat": round(self.mule.lat, 6),
            "lon": round(self.mule.lon, 6),
            "accuracy_m": 3.0,
            "description": "assistant mule",
        }


engine = SimulationEngine()
