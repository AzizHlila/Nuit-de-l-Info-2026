package com.namib.explorer.data

import com.namib.explorer.data.models.ChecklistItem
import com.namib.explorer.data.models.Coordinates
import com.namib.explorer.data.models.FeedMode
import com.namib.explorer.data.models.MapPoint
import com.namib.explorer.data.models.MissionAlert
import com.namib.explorer.data.models.MissionEvent
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.data.models.RouteLeg
import com.namib.explorer.data.models.StormState
import com.namib.explorer.data.models.Telemetry
import com.namib.explorer.data.remote.ApiException
import com.namib.explorer.data.remote.ExplorerApi
import com.namib.explorer.data.remote.Payloads
import com.namib.explorer.data.remote.array
import com.namib.explorer.data.remote.int
import com.namib.explorer.data.remote.obj
import com.namib.explorer.data.remote.str
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** The scenario buttons on the Simulation Lab screen. */
enum class SimulationEvent { NORMAL, EXTREME_HEAT, STORM, SNAKE, LOW_BATTERY, INACTIVITY }

/**
 * Single source of truth for the four screens.
 *
 * Two modes, decided once at start and re-decided whenever a call stops answering:
 *
 *   LIVE — the FastAPI backend replied to `GET /system/health`. Three polls keep the
 *          cockpit current: telemetry/vitals/alerts every 5 s, map + subsystems +
 *          devices every 15 s, and one hydrate pass for checklists and mission.
 *   MOCK — nothing is listening. The local seed below drives the screens so the
 *          cockpit still demos, and every write stays on the device.
 *
 * A poll that fails *after* boot flips back to MOCK rather than leaving stale
 * numbers on screen wearing a LIVE chip.
 */
class MissionRepository(
    private val api: ExplorerApi = ExplorerApi(),
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
) {
    private val mutableState = MutableStateFlow(MissionState.initial())
    val state: StateFlow<MissionState> = mutableState.asStateFlow()

    private var pollJob: Job? = null

    // The device inventory arrives on the slow poll but the fast telemetry tick needs
    // the explorer's battery from it, so the payload is held between polls.
    private var devicesPayload: JSONObject? = null

    private val fastPollMs = 5_000L
    private val slowPollMs = 15_000L

    // ----------------------------------------------------------------- lifecycle
    /** Start the backend probe and, if it answers, the poll loop. Idempotent. */
    @Synchronized
    fun start() {
        if (pollJob != null) return
        pollJob = scope.launch { runFeed() }
    }

    @Synchronized
    fun stop() {
        pollJob?.cancel()
        pollJob = null
    }

    private suspend fun runFeed() {
        if (!api.probe()) {
            enterMock("Backend unreachable — running the local simulation.")
            // Keep re-probing while the screen is up, so starting the API after the
            // app does not mean restarting the app.
            var reconnected = false
            while (scope.isActive) {
                delay(slowPollMs)
                if (api.probe()) {
                    reconnected = true
                    break
                }
            }
            if (!reconnected) return
        }

        mutableState.update { it.copy(feedMode = FeedMode.LIVE, lastError = null) }
        hydrate()
        if (!pump()) return
        refreshSlow()

        var tick = 0
        while (scope.isActive) {
            delay(fastPollMs)
            tick++
            // A transport failure means the backend went away mid-session: fall back
            // and stop polling instead of looping on timeouts.
            if (!pump()) return
            if (tick % (slowPollMs / fastPollMs).toInt() == 0) {
                if (!refreshSlow()) return
            }
        }
    }

    private fun enterMock(reason: String) {
        mutableState.update {
            it.copy(
                feedMode = FeedMode.MOCK,
                lastError = reason,
                isOnline = false,
                mapPoints = localMapPoints(),
                routeLegs = localRouteLegs()
            )
        }
    }

    // -------------------------------------------------------------------- hydrate
    /** One-shot calls for the things that do not change every few seconds. */
    private suspend fun hydrate() {
        // Every call is optional: a partially-implemented backend still paints.
        runCatching { api.checklists() }.onSuccess { payload ->
            val rows = Payloads.checklistItems(payload)
            if (rows.isNotEmpty()) mutableState.update { it.copy(checklist = rows) }
        }
        runCatching { api.readiness() }.onSuccess { payload ->
            Payloads.readiness(payload)?.let { readiness ->
                mutableState.update { it.copy(readiness = readiness) }
            }
        }
        runCatching { api.missionCurrent() }.onSuccess { payload ->
            payload.str("name")?.let { name ->
                mutableState.update { it.copy(missionName = name.uppercase()) }
            }
        }
        runCatching { api.environmentHistory() }.onSuccess { env ->
            runCatching { api.healthHistory() }.onSuccess { healthHistory ->
                mutableState.update { it.copy(trend = Payloads.trend(env, healthHistory)) }
            }
        }
        runCatching { api.tasks() }.onSuccess { payload ->
            // The task list is the only place overdue work is visible; fold it into
            // the shared event log so the Simulation screen shows it.
            val rows = payload.array("items").take(6).map { task ->
                MissionEvent(
                    time = Payloads.secondsOf(task.str("due_at") ?: ""),
                    title = (task.str("title") ?: "").uppercase(),
                    detail = "${task.str("status") ?: ""} · ${task.str("priority") ?: ""} · ${task.int("progress") ?: 0}%",
                    severity = if (task.str("status") == "blocked") "watch" else "info"
                )
            }
            if (rows.isNotEmpty()) mutableState.update { it.copy(events = rows) }
        }
    }

    // ------------------------------------------------------------------- fast poll
    /**
     * One telemetry tick: environment + vitals + alerts (+ vigilance and the HQ chip).
     * Returns false when the backend has stopped answering, after flipping to MOCK.
     */
    private suspend fun pump(): Boolean = try {
        val env = api.environmentCurrent()
        val vitalsPayload = api.healthCurrent()
        val alertPayload = api.alerts()
        val vigilance = runCatching { api.vigilance() }.getOrNull()
        val hq = runCatching { api.hqLatest() }.getOrNull()

        applyTelemetry(env, vitalsPayload, alertPayload, vigilance, hq)
        true
    } catch (error: CancellationException) {
        throw error
    } catch (error: ApiException) {
        if (error.status == 0) {
            enterMock("Backend unreachable — running the local simulation.")
            false
        } else {
            // A 4xx/5xx is one broken endpoint, not a dead backend: surface it and
            // keep the numbers already on screen.
            mutableState.update { it.copy(lastError = error.message) }
            true
        }
    }

    private fun applyTelemetry(
        env: JSONObject,
        vitalsPayload: JSONObject,
        alertPayload: JSONObject,
        vigilance: JSONObject?,
        hq: JSONObject?
    ) {
        val environment = Payloads.environment(env)
        val vitals = Payloads.vitals(vitalsPayload)
        val explorerBattery = explorerBattery()

        mutableState.update { current ->
            val telemetry = Telemetry(
                groundTemperature = environment.groundTemp.toInt(),
                airTemperature = environment.airTemp.toInt(),
                humidity = environment.humidity.toInt(),
                windSpeed = environment.windKmh.toInt(),
                heatRisk = Payloads.heatRiskFor(environment.airTemp, vitals.level, environment.groundTemp),
                battery = explorerBattery ?: current.telemetry.battery,
                water = current.telemetry.water,
                energy = current.telemetry.energy
            )

            current.copy(
                feedMode = FeedMode.LIVE,
                lastError = null,
                isOnline = true,
                telemetry = telemetry,
                vigilanceLevel = vigilance?.str("level") ?: vitals.level,
                explorerStatus = explorerStatusFrom(vigilance),
                syncTime = Payloads.clockOf(env.str("timestamp") ?: ""),
                alerts = Payloads.alerts(alertPayload),
                missionClock = missionClock(vitalsPayload.str("timestamp"), hq)
            )
        }
    }

    /**
     * The explorer's own battery has no field on `/health/current`; it is the
     * health monitor's battery from `GET /devices`. Null when the list has not
     * arrived yet, so the previous reading is kept.
     */
    private fun explorerBattery(): Int? = devicesPayload
        ?.array("items")
        ?.firstOrNull { it.str("type") == "health_monitor" || it.str("type") == "gps_tracker" }
        ?.obj("battery")
        ?.int("level")

    /**
     * `GET /health/vigilance` is the only backend source for "is the explorer still
     * moving and responsive". Derived here so the fragments stay dumb.
     */
    private fun explorerStatusFrom(vigilance: JSONObject?): String {
        vigilance ?: return "ACTIVE"
        return when {
            vigilance.str("responsiveness") == "no_response" -> "NO RESPONSE"
            vigilance.str("activity_level") == "resting" -> "NO MOVEMENT"
            else -> "ACTIVE"
        }
    }

    /** `DAY 04 14:32:18` — day from the expedition clock, time from the live tick. */
    private fun missionClock(vitalsTimestamp: String?, hq: JSONObject?): String {
        val day = hq?.int("expedition_day") ?: 4
        val seconds = Payloads.secondsOf(vitalsTimestamp ?: "").ifEmpty { "--:--:--" }
        return "DAY %02d %s".format(day, seconds)
    }

    // ------------------------------------------------------------------- slow poll
    /**
     * Map, subsystem cards and the device inventory. Slower than telemetry because
     * none of it moves every five seconds.
     */
    private suspend fun refreshSlow(): Boolean = try {
        val payload = api.map()
        val devices = runCatching { api.devices() }.getOrNull()
        val campOverview = runCatching { api.campOverview() }.getOrNull()
        val energy = runCatching { api.campEnergy() }.getOrNull()
        val water = runCatching { api.campWater() }.getOrNull()
        val infrastructure = runCatching { api.campInfrastructure() }.getOrNull()

        devicesPayload = devices

        val model = Payloads.map(payload)
        val securityContacts = payload.array("alerts")
            .count { it.str("category") in setOf("wildlife", "security") }

        mutableState.update { current ->
            current.copy(
                isOnline = true,
                position = model.position ?: current.position,
                mapPoints = model.points,
                routeLegs = model.legs,
                storm = model.storm,
                systems = Payloads.campSystems(campOverview, energy, water, infrastructure) +
                    Payloads.mapSystems(model.robots, securityContacts),
                telemetry = current.telemetry.copy(
                    water = water?.array("tanks")?.firstOrNull()?.int("percent")
                        ?: campOverview?.obj("water")?.int("reserve_percent")
                        ?: current.telemetry.water,
                    energy = energy?.obj("battery")?.int("percent")
                        ?: campOverview?.obj("energy")?.int("battery_percent")
                        ?: current.telemetry.energy
                )
            )
        }
        true
    } catch (error: CancellationException) {
        throw error
    } catch (error: ApiException) {
        if (error.status == 0) {
            enterMock("Backend unreachable — running the local simulation.")
            false
        } else {
            mutableState.update { it.copy(lastError = error.message) }
            true
        }
    }

    // -------------------------------------------------------------------- actions
    /**
     * Alert acknowledgement. The row flips immediately — a tap must feel instant —
     * and the PATCH is fire-and-forget; a failure restores the list and reports it.
     */
    fun acknowledgeAlert(id: String) {
        val previous = mutableState.value.alerts
        mutableState.update { current ->
            current.copy(alerts = current.alerts.map { if (it.id == id) it.copy(acknowledged = true) else it })
        }
        if (mutableState.value.feedMode != FeedMode.LIVE) return

        scope.launch {
            runCatching { api.acknowledgeAlert(id) }
                .onFailure { error ->
                    mutableState.update { it.copy(alerts = previous, lastError = error.message) }
                }
        }
    }

    /**
     * Checklist toggle. Live rows carry their backend ids, so the PATCH addresses
     * the exact checklist and item; seed-only rows simply flip locally.
     */
    fun toggleChecklist(item: ChecklistItem) {
        val previous = mutableState.value.checklist
        val next = !item.completed
        mutableState.update { current ->
            current.copy(checklist = current.checklist.map { if (it.id == item.id) it.copy(completed = next) else it })
        }

        val checklistId = item.apiChecklistId ?: return
        val itemId = item.apiItemId ?: return
        if (mutableState.value.feedMode != FeedMode.LIVE) return

        scope.launch {
            runCatching { api.setChecklistItem(checklistId, itemId, next) }
                .onFailure { error ->
                    mutableState.update { it.copy(checklist = previous, lastError = error.message) }
                }
        }
    }

    fun toggleMapLayer(layer: String) {
        mutableState.update { current ->
            when (layer) {
                "route" -> current.copy(showRoute = !current.showRoute)
                "equipment" -> current.copy(showEquipment = !current.showEquipment)
                else -> current.copy(showWaypoints = !current.showWaypoints)
            }
        }
    }

    fun checkIn() {
        logEvent("EXPLORER CHECK-IN", "Manual check-in received. Vigilance monitor reset.", "info")
        // The optimistic state flip mirrors what the backend is about to report.
        mutableState.update { it.copy(explorerStatus = "ACTIVE", vigilanceLevel = "nominal") }
        if (mutableState.value.feedMode != FeedMode.LIVE) return

        scope.launch {
            runCatching { api.checkin("ok") }
                .onSuccess { pump() }
                .onFailure { error -> mutableState.update { it.copy(lastError = error.message) } }
        }
    }

    fun setRoverCommand(command: String) {
        if (mutableState.value.feedMode != FeedMode.LIVE) {
            logEvent("QRX16 COMMAND", "$command command queued locally for rover.", "watch")
            return
        }
        // "Return to camp" is the rescue flow the subject names; the mule is the only
        // robot that can carry the explorer, so every recall targets it.
        if (command.contains("RETURN", ignoreCase = true)) {
            scope.launch {
                runCatching { api.orderRescue("camp", "Operator recall from the field cockpit.") }
                    .onSuccess {
                        logEvent("QRX16 RECALL", "Auto-return to camp ordered.", "watch")
                        refreshSlow()
                    }
                    .onFailure { error ->
                        mutableState.update { it.copy(lastError = error.message) }
                    }
            }
        } else {
            // There is no backend verb for "load mode"; say so instead of pretending.
            logEvent("QRX16 COMMAND", "$command has no remote verb; logged for the operator.", "info")
        }
    }

    /**
     * Scenario switch. The backend owns alert generation, so this only reports the
     * switch and pulls the result back; in MOCK mode the seed is mutated directly.
     */
    fun simulate(event: SimulationEvent) {
        if (mutableState.value.feedMode != FeedMode.LIVE) {
            simulateLocally(event)
            return
        }

        val scenario = when (event) {
            SimulationEvent.NORMAL -> "normal"
            SimulationEvent.EXTREME_HEAT -> "heatstroke"
            SimulationEvent.STORM -> "storm"
            SimulationEvent.SNAKE -> "snake-detection"
            SimulationEvent.LOW_BATTERY -> "low-battery"
            SimulationEvent.INACTIVITY -> "inactivity"
        }

        logEvent("SCENARIO SWITCH", "Sent '$scenario' to the simulation engine.", "info")
        scope.launch {
            runCatching { api.setScenario(scenario) }
                .onSuccess {
                    // Pull both streams straight back so the effect shows on this
                    // screen instead of one poll later.
                    pump()
                    refreshSlow()
                }
                .onFailure { error -> mutableState.update { it.copy(lastError = error.message) } }
        }
    }

    fun dismissError() = mutableState.update { it.copy(lastError = null) }

    // -------------------------------------------------------------------- helpers
    private fun logEvent(title: String, detail: String, severity: String) {
        val event = MissionEvent(time(), title, detail, severity)
        mutableState.update { current ->
            current.copy(events = listOf(event) + current.events.take(11))
        }
    }

    private fun time(): String = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())

    // ---------------------------------------------------------------- offline seed
    /**
     * The original client-side simulation, kept so the cockpit demos with nothing
     * running behind it. Deliberately narrow: the six scenario buttons.
     */
    private fun simulateLocally(event: SimulationEvent) {
        val now = time()
        mutableState.update { current ->
            when (event) {
                SimulationEvent.NORMAL -> current.copy(
                    telemetry = Telemetry(68, 46, 11, 18, "ELEVATED", 82, 64, 77),
                    explorerStatus = "ACTIVE",
                    vigilanceLevel = "nominal",
                    storm = null,
                    syncTime = "$now UTC",
                    systems = current.systems.map {
                        if (it.id == "ch2019") it.copy(value = "PATROLLING", state = "ok") else it
                    },
                    alerts = current.alerts.filterNot { it.source == "SIMULATION LAB" },
                    events = prepend(current.events, MissionEvent(now, "NORMAL CONDITIONS", "Baseline desert telemetry restored.", "info"))
                )
                SimulationEvent.EXTREME_HEAT -> current.copy(
                    telemetry = current.telemetry.copy(groundTemperature = 70, airTemperature = 47, humidity = 5, heatRisk = "CRITICAL"),
                    vigilanceLevel = "elevated",
                    alerts = prependAlert(current.alerts, "CRITICAL", "SIMULATION LAB", "Extreme heat profile active. Delay movement and initiate cooling protocol.", "$now UTC"),
                    events = prepend(current.events, MissionEvent(now, "EXTREME HEAT", "Ground +70°C / air +47°C profile activated.", "critical"))
                )
                SimulationEvent.STORM -> current.copy(
                    storm = STORM_SEED,
                    telemetry = current.telemetry.copy(windSpeed = 64, humidity = 22),
                    alerts = prependAlert(current.alerts, "CRITICAL", "SIMULATION LAB", "Storm cell approaching planned route. Return to habitat window recommended.", "$now UTC"),
                    events = prepend(current.events, MissionEvent(now, "STORM ACTIVATED", "Hazard overlay and return-to-camp warning enabled.", "critical"))
                )
                SimulationEvent.SNAKE -> current.copy(
                    systems = current.systems.map {
                        if (it.id == "ch2019") it.copy(value = "SNAKE DETECTED", state = "alert") else it
                    },
                    alerts = prependAlert(current.alerts, "CRITICAL", "CH2019", "Perimeter sensor detected a snake near camp. Maintain safe distance.", "$now UTC"),
                    events = prepend(current.events, MissionEvent(now, "CH2019 DETECTION", "Snake detection alert propagated to Star Command.", "critical"))
                )
                SimulationEvent.LOW_BATTERY -> current.copy(
                    telemetry = current.telemetry.copy(battery = 18, energy = 29),
                    systems = current.systems.map {
                        if (it.id == "energy") it.copy(value = "LOW RESERVE", state = "alert") else it
                    },
                    alerts = prependAlert(current.alerts, "WATCH", "ENERGY BUS", "Battery reserve below safe return threshold.", "$now UTC"),
                    events = prepend(current.events, MissionEvent(now, "LOW BATTERY", "Energy reserve crossed the safe return threshold.", "watch"))
                )
                SimulationEvent.INACTIVITY -> current.copy(
                    explorerStatus = "NO MOVEMENT",
                    vigilanceLevel = "high_risk",
                    alerts = prependAlert(current.alerts, "CRITICAL", "VIGILANCE MONITOR", "No movement detected. Tap CHECK-IN or initiate rover return procedure.", "$now UTC"),
                    events = prepend(current.events, MissionEvent(now, "INACTIVITY WATCH", "Explorer movement signal has been quiet for the configured window.", "critical"))
                )
            }
        }
    }

    private fun prepend(events: List<MissionEvent>, event: MissionEvent): List<MissionEvent> =
        listOf(event) + events.take(11)

    private fun prependAlert(
        alerts: List<MissionAlert>,
        severity: String,
        source: String,
        message: String,
        time: String
    ): List<MissionAlert> =
        listOf(MissionAlert("local-${System.nanoTime()}", severity, source, message, time)) + alerts.take(7)

    /** The offline map: camp, helisurface, water cache, both robots and the solar array. */
    private fun localMapPoints(): List<MapPoint> = listOf(
        MapPoint("camp", "BASE HABITAT", "habitat", CAMP_LAT, CAMP_LON, "Sealed habitat and mission control"),
        MapPoint("helipad", "HELISURFACE", "helipad", -24.8400, 15.8300, "Emergency landing surface"),
        MapPoint("water", "WATER STATION", "infrastructure", -24.72715, 15.3428, "Reserve water cache"),
        MapPoint("qrx16", "QRX16", "robot", -24.7200, 15.3200, "Automated 4x4 rover"),
        MapPoint("ch2019", "CH2019", "robot", -24.7450, 15.2300, "Perimeter sensor robot"),
        MapPoint("solar", "SOLAR ARRAY", "infrastructure", -24.7050, 15.2900, "Primary energy installation")
    )

    /** Two legs, one walked and one planned, so the offline route still reads as a plan. */
    private fun localRouteLegs(): List<RouteLeg> = listOf(
        RouteLeg(
            listOf(
                Coordinates(CAMP_LAT, CAMP_LON, "CAMP"),
                Coordinates(-24.7550, 15.4050, "DRY RIVERBED"),
                Coordinates(-24.7900, 15.5600, "DUNE SHOULDER")
            ),
            "completed"
        ),
        RouteLeg(
            listOf(
                Coordinates(-24.7900, 15.5600, "DUNE SHOULDER"),
                Coordinates(-24.8140, 15.7050, "RIDGE"),
                Coordinates(-24.8400, 15.8300, "HELISURFACE")
            ),
            "planned"
        )
    )

    companion object {
        private const val CAMP_LAT = -24.727390
        private const val CAMP_LON = 15.342391

        private val STORM_SEED = StormState(
            active = true,
            latitude = -24.799509,
            longitude = 15.305185,
            radiusM = 2500,
            intensity = 0.7,
            headingDeg = 45.0,
            speedMps = 12.0,
            distanceToCampM = 8700,
            etaCamp = null,
            overhead = false
        )
    }
}
