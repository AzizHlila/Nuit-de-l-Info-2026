package com.namib.explorer.data.remote

import org.json.JSONObject

/**
 * Every call the app makes, in one place, mirroring `frontend/src/services/apiClient.js`.
 * A fragment never builds a path; it asks for `api.mission.current()` and gets JSON.
 */
class ExplorerApi(private val client: ApiClient = ApiClient()) {

    suspend fun probe(): Boolean = client.probe()

    // ------------------------------------------------------------------ snapshot
    /** GET /dashboard — one aggregated call that covers the whole cockpit. */
    suspend fun dashboard(): JSONObject = client.get("/dashboard")

    // ------------------------------------------------------------------ cockpit
    suspend fun environmentCurrent(): JSONObject = client.get("/environment/current")

    suspend fun environmentHistory(limit: Int = 60): JSONObject =
        client.get("/environment/history", mapOf("limit" to limit.toString()))

    suspend fun healthCurrent(): JSONObject = client.get("/health/current")

    suspend fun healthHistory(limit: Int = 60): JSONObject =
        client.get("/health/history", mapOf("limit" to limit.toString()))

    suspend fun healthStatus(): JSONObject = client.get("/health/status")

    suspend fun vigilance(): JSONObject = client.get("/health/vigilance")

    suspend fun checkin(kind: String = "ok", note: String? = null): JSONObject =
        client.post("/health/checkins", JSONObject().put("kind", kind).putOpt("note", note))

    // ----------------------------------------------------------------- location
    suspend fun locationCurrent(): JSONObject = client.get("/location/current")

    suspend fun locationHistory(limit: Int = 60): JSONObject =
        client.get("/location/history", mapOf("limit" to limit.toString()))

    suspend fun locationRoute(): JSONObject = client.get("/location/route")

    // ---------------------------------------------------------------------- map
    suspend fun map(): JSONObject = client.get("/map")

    // ------------------------------------------------------------------ devices
    suspend fun devices(): JSONObject = client.get("/devices", mapOf("limit" to "50"))

    // -------------------------------------------------------------------- camp
    suspend fun campOverview(): JSONObject = client.get("/camp/overview")

    suspend fun campEnergy(): JSONObject = client.get("/camp/energy")

    suspend fun campWater(): JSONObject = client.get("/camp/water")

    suspend fun campInfrastructure(): JSONObject = client.get("/camp/infrastructure")

    suspend fun equipment(): JSONObject = client.get("/camp/equipment")

    suspend fun readiness(sortie: String = "long"): JSONObject =
        client.get("/camp/equipment/readiness", mapOf("sortie" to sortie))

    // ------------------------------------------------------------------ alerts
    suspend fun alerts(status: String = "active,acknowledged", limit: Int = 100): JSONObject =
        client.get("/alerts", mapOf("status" to status, "limit" to limit.toString()))

    suspend fun acknowledgeAlert(id: String, note: String? = null): JSONObject =
        client.patch(
            "/alerts/${encode(id)}/acknowledge",
            JSONObject().putOpt("note", note).put("by", "explorer")
        )

    // ---------------------------------------------------------------- checklist
    suspend fun checklists(): JSONObject = client.get("/checklists", mapOf("limit" to "50"))

    suspend fun setChecklistItem(
        checklistId: String,
        itemId: String,
        done: Boolean,
        note: String? = null
    ): JSONObject = client.patch(
        "/checklists/${encode(checklistId)}/items/${encode(itemId)}",
        JSONObject().put("done", done).putOpt("note", note)
    )

    // ------------------------------------------------------------------ mission
    suspend fun missionCurrent(): JSONObject = client.get("/missions/current")

    suspend fun tasks(): JSONObject = client.get("/missions/tasks", mapOf("limit" to "50"))

    // --------------------------------------------------------------------- hq
    suspend fun hqLatest(): JSONObject = client.get("/hq/reports/latest")

    suspend fun hqReports(limit: Int = 10): JSONObject =
        client.get("/hq/reports", mapOf("limit" to limit.toString()))

    suspend fun transmit(channel: String = "satellite", note: String? = null): JSONObject =
        client.post("/hq/reports", JSONObject().put("channel", channel).putOpt("note", note))

    // ------------------------------------------------------------------ system
    suspend fun health(): JSONObject = client.get("/system/health")

    suspend fun scenario(): JSONObject = client.get("/system/scenario")

    /** Scenario ids: `normal`, `heatstroke`, `storm`, `snake-detection`, `low-battery`, `inactivity`. */
    suspend fun setScenario(scenario: String): JSONObject =
        client.post("/system/scenario", JSONObject().put("scenario", scenario))

    suspend fun setSpeed(speed: Double): JSONObject =
        client.patch("/system/speed", JSONObject().put("speed", speed))

    suspend fun setStorm(intensity: Double): JSONObject =
        client.post("/system/storm", JSONObject().put("intensity", intensity))

    suspend fun setHeat(offsetC: Double): JSONObject =
        client.post("/system/heat", JSONObject().put("offset_c", offsetC))

    // ------------------------------------------------------------------ robots
    suspend fun rescue(muleId: String = TRANSPORT_MULE_ID): JSONObject =
        client.get("/robots/${encode(muleId)}/rescue")

    /** Only the transport mule can carry the explorer, so recalls always target it. */
    suspend fun orderRescue(
        target: String,
        reason: String? = null,
        muleId: String = TRANSPORT_MULE_ID
    ): JSONObject = client.post(
        "/robots/${encode(muleId)}/rescue",
        JSONObject().put("target", target).putOpt("reason", reason)
    )

    private fun encode(value: String): String =
        java.net.URLEncoder.encode(value, "UTF-8").replace("+", "%20")

    companion object {
        const val TRANSPORT_MULE_ID = "dev-robot-01"
        const val PATROL_ROBOT_ID = "dev-robot-02"
    }
}
