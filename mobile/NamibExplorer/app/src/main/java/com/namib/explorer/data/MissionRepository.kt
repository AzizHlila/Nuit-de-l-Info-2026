package com.namib.explorer.data

import com.namib.explorer.data.models.ChecklistItem
import com.namib.explorer.data.models.MissionAlert
import com.namib.explorer.data.models.MissionEvent
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.data.models.SystemStatus
import com.namib.explorer.data.models.Telemetry
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MissionRepository {
    private val mutableState = MutableStateFlow(MissionState.initial())
    val state: StateFlow<MissionState> = mutableState.asStateFlow()

    fun acknowledgeAlert(id: Long) {
        mutableState.update { current ->
            current.copy(alerts = current.alerts.map { if (it.id == id) it.copy(acknowledged = true) else it })
        }
    }

    fun toggleChecklist(item: ChecklistItem) {
        mutableState.update { current ->
            current.copy(checklist = current.checklist.map { if (it.id == item.id) it.copy(completed = !it.completed) else it })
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

    fun simulate(event: SimulationEvent) {
        val now = time()
        mutableState.update { current ->
            val result = when (event) {
                SimulationEvent.NORMAL -> current.copy(
                    telemetry = Telemetry(68, 46, 11, 18, "ELEVATED", 82, 64, 77),
                    explorerStatus = "ACTIVE",
                    vigilance = "NOMINAL",
                    stormActive = false,
                    syncTime = "$now UTC",
                    systems = current.systems.map { if (it.id == "ch2019") it.copy(value = "PATROLLING", state = "ok") else it },
                    alerts = current.alerts.filterNot { it.source == "SIMULATION LAB" },
                    events = addEvent(current.events, MissionEvent(now, "NORMAL CONDITIONS", "Baseline desert telemetry restored.", "info"))
                )
                SimulationEvent.EXTREME_HEAT -> current.copy(
                    telemetry = current.telemetry.copy(groundTemperature = 70, airTemperature = 47, humidity = 5, heatRisk = "CRITICAL"),
                    vigilance = "HEAT LOAD",
                    alerts = addAlert(current.alerts, MissionAlert(System.currentTimeMillis(), "CRITICAL", "SIMULATION LAB", "Extreme heat profile active. Delay movement and initiate cooling protocol.", "$now UTC")),
                    events = addEvent(current.events, MissionEvent(now, "EXTREME HEAT", "Ground +70°C / air +47°C profile activated.", "critical"))
                )
                SimulationEvent.STORM -> current.copy(
                    stormActive = true,
                    telemetry = current.telemetry.copy(windSpeed = 64, humidity = 22),
                    alerts = addAlert(current.alerts, MissionAlert(System.currentTimeMillis(), "CRITICAL", "SIMULATION LAB", "Storm cell approaching planned route. Return to habitat window recommended.", "$now UTC")),
                    events = addEvent(current.events, MissionEvent(now, "STORM ACTIVATED", "Hazard overlay and return-to-camp warning enabled.", "critical"))
                )
                SimulationEvent.SNAKE -> current.copy(
                    systems = current.systems.map { if (it.id == "ch2019") it.copy(value = "SNAKE DETECTED", state = "alert") else it },
                    alerts = addAlert(current.alerts, MissionAlert(System.currentTimeMillis(), "CRITICAL", "CH2019", "Perimeter sensor detected a snake near camp. Maintain safe distance.", "$now UTC")),
                    events = addEvent(current.events, MissionEvent(now, "CH2019 DETECTION", "Snake detection alert propagated to Star Command.", "critical"))
                )
                SimulationEvent.LOW_BATTERY -> current.copy(
                    telemetry = current.telemetry.copy(battery = 18, energy = 29),
                    systems = current.systems.map { if (it.id == "energy") it.copy(value = "LOW RESERVE", state = "alert") else it },
                    alerts = addAlert(current.alerts, MissionAlert(System.currentTimeMillis(), "WATCH", "ENERGY BUS", "Battery reserve below safe return threshold.", "$now UTC")),
                    events = addEvent(current.events, MissionEvent(now, "LOW BATTERY", "Energy reserve crossed the safe return threshold.", "watch"))
                )
                SimulationEvent.INACTIVITY -> current.copy(
                    explorerStatus = "NO MOVEMENT",
                    vigilance = "CHECK REQUIRED",
                    alerts = addAlert(current.alerts, MissionAlert(System.currentTimeMillis(), "CRITICAL", "VIGILANCE MONITOR", "No movement detected. Tap CHECK-IN or initiate rover return procedure.", "$now UTC")),
                    events = addEvent(current.events, MissionEvent(now, "INACTIVITY WATCH", "Explorer movement signal has been quiet for the configured window.", "critical"))
                )
            }
            result
        }
    }

    fun checkIn() {
        mutableState.update { current ->
            current.copy(
                explorerStatus = "ACTIVE",
                vigilance = "NOMINAL",
                alerts = current.alerts.filterNot { it.source == "VIGILANCE MONITOR" },
                events = addEvent(current.events, MissionEvent(time(), "EXPLORER CHECK-IN", "Manual check-in received. Vigilance monitor reset.", "info"))
            )
        }
    }

    fun setRoverCommand(command: String) {
        mutableState.update { current ->
            current.copy(
                events = addEvent(current.events, MissionEvent(time(), "QRX16 COMMAND", "$command command queued locally for rover.", "watch")),
                alerts = addAlert(current.alerts, MissionAlert(System.currentTimeMillis(), "INFO", "QRX16", "$command command is queued for execution.", "${time()} UTC"))
            )
        }
    }

    private fun addEvent(events: List<MissionEvent>, event: MissionEvent): List<MissionEvent> = listOf(event) + events.take(11)
    private fun addAlert(alerts: List<MissionAlert>, alert: MissionAlert): List<MissionAlert> = listOf(alert) + alerts.take(7)
    private fun time(): String = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())
}

enum class SimulationEvent {
    NORMAL,
    EXTREME_HEAT,
    STORM,
    SNAKE,
    LOW_BATTERY,
    INACTIVITY
}
