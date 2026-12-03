package com.example.sonsoftheforest.data.model

data class TelemetryDto(
    val airTempC: Double,
    val groundTempC: Double,
    val humidityPercent: Int,
    val windSpeedKmh: Int,
    val heatstrokeRisk: String, // "LOW", "MODERATE", "HIGH"
    val alertMessage: String?
)

data class ChecklistItemDto(
    val id: Int,
    val category: String, // "RAID_GEAR", "MEDICAL", "MAINTENANCE"
    val title: String,
    val detail: String,
    val isChecked: Boolean,
    val isOperational: Boolean
)