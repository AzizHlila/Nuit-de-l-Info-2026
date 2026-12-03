package com.example.sonsoftheforest.ui.cockpit

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.sonsoftheforest.data.model.ChecklistItemDto
import com.example.sonsoftheforest.data.model.TelemetryDto
import com.example.sonsoftheforest.data.remote.RetrofitClient
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class CockpitUiState(
    val isLoading: Boolean = false,
    val telemetry: TelemetryDto? = null,
    val checklist: List<ChecklistItemDto> = emptyList(),
    val errorMessage: String? = null
)

class CockpitViewModel : ViewModel() {

    // Set to false once your friend's backend API is running
    private val useMockData = true

    private val _uiState = MutableStateFlow(CockpitUiState(isLoading = true))
    val uiState: StateFlow<CockpitUiState> = _uiState.asStateFlow()

    init {
        loadCockpitData()
    }

    fun loadCockpitData() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }

            if (useMockData) {
                _uiState.value = CockpitUiState(
                    isLoading = false,
                    telemetry = TelemetryDto(
                        airTempC = 47.0,
                        groundTempC = 70.0,
                        humidityPercent = 12,
                        windSpeedKmh = 24,
                        heatstrokeRisk = "HIGH",
                        alertMessage = "CH2019 Perimeter Alert: Snake detected 15m North of camp."
                    ),
                    checklist = listOf(
                        ChecklistItemDto(1, "RAID_GEAR", "Water Supply (12L)", "4-day raid minimum", isChecked = true, isOperational = true),
                        ChecklistItemDto(2, "RAID_GEAR", "Satellite Radio & Phone", "Battery 98% - Ready", isChecked = true, isOperational = true),
                        ChecklistItemDto(3, "MAINTENANCE", "QrX16 Mule Robot", "Auto-return helipad route verified", isChecked = false, isOperational = true),
                        ChecklistItemDto(4, "MEDICAL", "Morning Hydration & Vitals", "Log heart rate & core temp", isChecked = false, isOperational = true),
                        ChecklistItemDto(5, "MAINTENANCE", "Solar Panel Array", "Clean desert dust before departure", isChecked = false, isOperational = false)
                    )
                )
                return@launch
            }

            try {
                val telemetry = RetrofitClient.api.getLatestTelemetry()
                val items = RetrofitClient.api.getChecklist()
                _uiState.value = CockpitUiState(
                    isLoading = false,
                    telemetry = telemetry,
                    checklist = items
                )
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = e.localizedMessage ?: "Connection to QG Central failed"
                    )
                }
            }
        }
    }

    fun onToggleItem(itemId: Int) {
        // Optimistic UI update so tapping feels instant in the field
        _uiState.update { state ->
            state.copy(
                checklist = state.checklist.map { item ->
                    if (item.id == itemId) item.copy(isChecked = !item.isChecked) else item
                }
            )
        }

        if (!useMockData) {
            viewModelScope.launch {
                try {
                    RetrofitClient.api.toggleChecklistItem(itemId)
                } catch (_: Exception) {
                    loadCockpitData() // Revert on failure
                }
            }
        }
    }
}