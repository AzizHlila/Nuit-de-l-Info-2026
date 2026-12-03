package com.example.sonsoftheforest.data.remote

import com.example.sonsoftheforest.data.model.ChecklistItemDto
import com.example.sonsoftheforest.data.model.TelemetryDto
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.Path

interface ApiService {
    @GET("api/telemetry/latest")
    suspend fun getLatestTelemetry(): TelemetryDto

    @GET("api/checklists")
    suspend fun getChecklist(): List<ChecklistItemDto>

    @PATCH("api/checklists/{id}/toggle")
    suspend fun toggleChecklistItem(@Path("id") id: Int): ChecklistItemDto
}