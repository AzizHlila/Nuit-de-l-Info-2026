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

data class SystemStatus(
    val id: String,
    val label: String,
    val value: String,
    val state: String
)

data class MissionAlert(
    val id: Long,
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
    val note: String = ""
)

data class MissionEvent(
    val time: String,
    val title: String,
    val detail: String,
    val severity: String
)

data class MissionState(
    val missionClock: String,
    val syncTime: String,
    val isOnline: Boolean,
    val explorerStatus: String,
    val vigilance: String,
    val position: Coordinates,
    val telemetry: Telemetry,
    val systems: List<SystemStatus>,
    val alerts: List<MissionAlert>,
    val checklist: List<ChecklistItem>,
    val events: List<MissionEvent>,
    val stormActive: Boolean,
    val showRoute: Boolean,
    val showEquipment: Boolean,
    val showWaypoints: Boolean
) {
    val completedChecklistCount: Int
        get() = checklist.count { it.completed }

    val readiness: String
        get() = if (completedChecklistCount >= checklist.size - 2 && !stormActive) "GO" else "NO-GO"

    companion object {
        fun initial(): MissionState = MissionState(
            missionClock = "DAY 04 14:32:18",
            syncTime = "14:31:52 UTC",
            isOnline = true,
            explorerStatus = "ACTIVE",
            vigilance = "NOMINAL",
            position = Coordinates(-24.7312, 15.2748, "SIMULATED EXPLORER POSITION"),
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
                MissionAlert(1L, "WATCH", "THERMAL MONITOR", "Heat exposure risk elevated. Delay departure if trend continues.", "14:29 UTC"),
                MissionAlert(2L, "INFO", "STAR COMMAND", "Daily telemetry package synchronized.", "14:18 UTC", true)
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
            stormActive = false,
            showRoute = true,
            showEquipment = true,
            showWaypoints = true
        )
    }
}
