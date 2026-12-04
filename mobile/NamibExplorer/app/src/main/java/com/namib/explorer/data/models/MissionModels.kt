package com.namib.explorer.data.models

data class Coordinates(
    val latitude: Double,
    val longitude: Double,
    val label: String
) {
    val formatted: String
        get() = "%+.4f, %+.4f".format(latitude, longitude)
}

data class Telemetry(
    val groundTemperature: Int,
    val airTemperature: Int,
    val humidity: Int,
    val windSpeed: Int,
    val heatRisk: String,
    val battery: Int,
    val water: Int,
    val energy: Int
)

/** One card in the connected-subsystems grid. */
data class SystemStatus(
    val id: String,
    val label: String,
    /** Short uppercase value, e.g. `NOMINAL`, `64%`, `PATROLLING`. */
    val value: String,
    /** ok | ready | watch | alert — drives the dot and value colour. */
    val state: String,
    /** One line of detail for the tap-through. */
    val detail: String = ""
)

data class MissionAlert(
    val id: String,
    val severity: String,
    val source: String,
    val message: String,
    val time: String,
    val acknowledged: Boolean = false
)

data class ChecklistItem(
    val id: String,
    val category: String,
    val title: String,
    val detail: String,
    val priority: String,
    val completed: Boolean = false,
    val note: String = "",
    /** The `cl-*` item id on the backend, when this row is persisted there. */
    val apiItemId: String? = null,
    /** The `cl-pre-departure` / `cl-daily` checklist that owns the item. */
    val apiChecklistId: String? = null
)

data class MissionEvent(
    val time: String,
    val title: String,
    val detail: String,
    val severity: String
)

/** A map point of interest: habitat, infrastructure, robot, waypoint, alert pin. */
data class MapPoint(
    val id: String,
    val name: String,
    /** habitat | infrastructure | helipad | robot | explorer | waypoint | alert | equipment */
    val kind: String,
    val latitude: Double,
    val longitude: Double,
    val detail: String = "",
    /** ok | ready | watch | alert — marker tint. */
    val state: String = "ready",
    val reached: Boolean = false
)

/** A route leg, drawn in its own colour so progress is readable at a glance. */
data class RouteLeg(
    val points: List<Coordinates>,
    /** completed | active | planned */
    val status: String
)

/** The moving storm cell from the weather simulator. */
data class StormState(
    val active: Boolean,
    val latitude: Double,
    val longitude: Double,
    val radiusM: Int,
    val intensity: Double,
    val headingDeg: Double,
    val speedMps: Double,
    val distanceToCampM: Int,
    val etaCamp: String?,
    val overhead: Boolean
)

/** `GET /camp/equipment/readiness` — the subject's "did I pack everything?" question. */
data class Readiness(
    val ready: Boolean,
    val sortie: String,
    val summary: String,
    val checks: Int,
    val passing: Int,
    val blocking: List<String>
)

/** One point of the telemetry chart. */
data class TrendPoint(val label: String, val timestamp: String, val value: Float)

/**
 * Where the numbers come from. `PROBING` is only the first moment after start;
 * `LIVE` means the FastAPI backend answered; `MOCK` is the local fallback so the
 * cockpit still works with nothing running.
 */
enum class FeedMode { PROBING, LIVE, MOCK }

data class MissionState(
    val feedMode: FeedMode,
    val lastError: String?,
    val missionClock: String,
    val syncTime: String,
    val missionName: String,
    val isOnline: Boolean,
    val explorerStatus: String,
    /** nominal | elevated | high_risk | critical */
    val vigilanceLevel: String,
    val position: Coordinates,
    val telemetry: Telemetry,
    val systems: List<SystemStatus>,
    val alerts: List<MissionAlert>,
    val checklist: List<ChecklistItem>,
    val events: List<MissionEvent>,
    val storm: StormState?,
    val readiness: Readiness?,
    val mapPoints: List<MapPoint>,
    val routeLegs: List<RouteLeg>,
    val trend: List<TrendPoint>,
    val showRoute: Boolean,
    val showEquipment: Boolean,
    val showWaypoints: Boolean
) {
    val completedChecklistCount: Int
        get() = checklist.count { it.completed }

    /**
     * Departure verdict. The backend's `/camp/equipment/readiness` is authoritative
     * when it is available; otherwise the checklist and the storm drive it.
     */
    val readinessLabel: String
        get() {
            val backend = readiness
            if (backend != null) return if (backend.ready) "GO" else "NO-GO"
            return if (completedChecklistCount >= checklist.size - 2 && storm?.active != true) "GO" else "NO-GO"
        }

    val readinessDetail: String
        get() {
            val backend = readiness
            if (backend != null) {
                return if (backend.blocking.isEmpty()) {
                    "${backend.passing}/${backend.checks} checks · ${backend.sortie} sortie"
                } else {
                    "${backend.blocking.size} blocking · ${backend.passing}/${backend.checks} checks"
                }
            }
            return "$completedChecklistCount / ${checklist.size} checks complete"
        }

    /** 0-100 for the readiness bar. */
    val readinessPercent: Int
        get() {
            val backend = readiness
            if (backend != null && backend.checks > 0) return backend.passing * 100 / backend.checks
            return if (checklist.isEmpty()) 0 else completedChecklistCount * 100 / checklist.size
        }

    val vigilance: String
        get() = when (vigilanceLevel) {
            "critical" -> "CRITICAL"
            "high_risk" -> "HIGH RISK"
            "elevated" -> "ELEVATED"
            else -> "NOMINAL"
        }

    /** Whether the numbers are measured or simulated — printed beside every GPS readout. */
    val uncertaintyLabel: String
        get() = if (feedMode == FeedMode.LIVE) "LIVE" else "SIMULATED"

    companion object {
        fun initial(): MissionState = MissionState(
            feedMode = FeedMode.PROBING,
            lastError = null,
            missionClock = "DAY 04 14:32:18",
            syncTime = "14:31:52 UTC",
            missionName = "NAMIB-121",
            isOnline = false,
            explorerStatus = "ACTIVE",
            vigilanceLevel = "nominal",
            position = Coordinates(-24.72739, 15.342391, "SIMULATED EXPLORER POSITION"),
            telemetry = Telemetry(68, 46, 11, 18, "ELEVATED", 82, 64, 77),
            systems = listOf(
                SystemStatus("health", "HEALTH", "NOMINAL", "ok"),
                SystemStatus("habitat", "HABITAT", "SEALED", "ok"),
                SystemStatus("water", "WATER", "64%", "ok"),
                SystemStatus("energy", "ENERGY", "77%", "ok"),
                SystemStatus("comms", "COMMS", "LINKED", "ok"),
                SystemStatus("drone", "DRONE", "STANDBY", "ready"),
                SystemStatus("qrx16", "QRX16", "READY", "ready"),
                SystemStatus("ch2019", "CH2019", "PATROLLING", "ok")
            ),
            alerts = listOf(
                MissionAlert("1", "WATCH", "THERMAL MONITOR", "Heat exposure risk elevated. Delay departure if trend continues.", "14:29 UTC"),
                MissionAlert("2", "INFO", "STAR COMMAND", "Daily telemetry package synchronized.", "14:18 UTC", true)
            ),
            checklist = listOf(
                ChecklistItem("water", "OUT-OF-CAMP", "Water reserve", "Minimum 18 L for a four-day raid", "HIGH"),
                ChecklistItem("comms", "OUT-OF-CAMP", "Radio and satellite phone", "Charge above 80%, emergency channel set", "HIGH", true),
                ChecklistItem("medical", "MEDICAL", "Heat protocol kit", "Electrolytes, cooling wrap, pulse sensor", "HIGH"),
                ChecklistItem("food", "OUT-OF-CAMP", "Food ration pack", "Four days plus contingency ration", "MED", true),
                ChecklistItem("solar", "MAINTENANCE", "Solar installation", "Inspect connectors and clean panel surface", "MED"),
                ChecklistItem("wind", "MAINTENANCE", "Wind system", "Check turbine brake and cable tension", "LOW", true),
                ChecklistItem("robot", "MAINTENANCE", "QrX16 and CH2019", "Run mobility, perimeter and return-to-camp tests", "HIGH"),
                ChecklistItem("habitat", "PROTOCOLS", "Habitat inspection", "Seal check, beacon, emergency hatch", "MED", true)
            ),
            events = listOf(
                MissionEvent("14:31:52", "SYNC COMPLETE", "Telemetry package received by Star Command.", "info"),
                MissionEvent("14:29:08", "HEAT WATCH", "Physiological risk trend moved to elevated.", "watch"),
                MissionEvent("14:18:46", "ROUTE CHECK", "Raid route and helisurface coordinates verified.", "info")
            ),
            storm = null,
            readiness = null,
            mapPoints = emptyList(),
            routeLegs = emptyList(),
            trend = emptyList(),
            showRoute = true,
            showEquipment = true,
            showWaypoints = true
        )
    }
}
