package com.namib.explorer.data.remote

import com.namib.explorer.data.models.ChecklistItem
import com.namib.explorer.data.models.Coordinates
import com.namib.explorer.data.models.MapPoint
import com.namib.explorer.data.models.MissionAlert
import com.namib.explorer.data.models.Readiness
import com.namib.explorer.data.models.RouteLeg
import com.namib.explorer.data.models.StormState
import com.namib.explorer.data.models.SystemStatus
import com.namib.explorer.data.models.TrendPoint
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

// ---------------------------------------------------------------------- helpers
// Declared at file level so the repository can import them directly. An extension
// inside an `object` is only callable with that object as receiver, never as an
// import.

/** Numeric field, or null when absent, JSON-null or not parseable. */
fun JSONObject.num(key: String): Double? {
    if (!has(key) || isNull(key)) return null
    val value = optDouble(key, Double.NaN)
    return if (value.isNaN()) null else value
}

fun JSONObject.int(key: String): Int? = num(key)?.roundToInt()

fun JSONObject.str(key: String): String? {
    if (!has(key) || isNull(key)) return null
    val value = optString(key, "")
    return value.ifEmpty { null }
}

fun JSONObject.bool(key: String): Boolean? {
    if (!has(key) || isNull(key)) return null
    return optBoolean(key)
}

/** `[{...}, ...]` -> list of objects, skipping anything that is not an object. */
fun JSONObject.array(key: String): List<JSONObject> {
    val array = optJSONArray(key) ?: return emptyList()
    return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
}

fun JSONObject.arrayOfString(key: String): List<String> {
    val array = optJSONArray(key) ?: return emptyList()
    return (0 until array.length()).mapNotNull { array.optString(it, "").ifEmpty { null } }
}

fun JSONObject.obj(key: String): JSONObject? = optJSONObject(key)

/**
 * Backend payload -> app models.
 *
 * The API speaks *measurement arrays* (`[{metric, value, unit, status}, ...]`) with
 * snake_case and metres per second; the screens want flat uppercase chips in km/h.
 * Every translation lives here, so no fragment ever learns the wire format.
 *
 * Mirrors `frontend/src/services/adapters.js`, including the two readings the weather
 * station cannot measure directly (ground temperature and visibility).
 */
object Payloads {

    private const val MPS_TO_KMH = 3.6

    /** `[{metric, value, ...}]` -> `{metric -> value}`. */
    private fun measurementMap(payload: JSONObject?): Map<String, Double> {
        val map = mutableMapOf<String, Double>()
        payload?.array("measurements")?.forEach { measurement ->
            measurement.num("value")?.let { map[measurement.optString("metric")] = it }
        }
        return map
    }

    private fun Map<String, Double>.at(key: String): Double? = this[key]

    private fun Double.rounded(digits: Int = 1): Double {
        var factor = 1.0
        repeat(digits) { factor *= 10 }
        return (this * factor).roundToInt() / factor
    }

    // --------------------------------------------------------------- environment
    /**
     * Visibility is not a weather-station metric; it is fitted to the dust load.
     * ~25 km in clean air, under 1 km in a dust storm — same curve as the web app.
     */
    fun visibilityForDust(dust: Double?): Double {
        if (dust == null) return 14.0
        val km = 40 - 38 * min(dust, 1800.0) / 1800
        return max(0.4, min(25.0, km.roundToInt() / 10.0))
    }

    /**
     * The station has no ground probe. Bare sand runs well above air temperature in
     * sun and level with it after dark, so it is modelled from irradiance:
     * 0 W/m² at night, ~+17 °C on the sand at midday.
     */
    fun groundTempFor(airTemp: Double, irradiance: Double?): Double {
        if (irradiance == null) return airTemp
        val lift = 17 * min(max(irradiance, 0.0), 1050.0) / 1050
        return (airTemp + lift).rounded()
    }

    /** Backend health levels -> the heat-risk vocabulary the banner already uses. */
    fun heatRiskFor(airTemp: Double, level: String?, groundTemp: Double): String = when {
        level == "critical" || groundTemp >= 65 -> "CRITICAL"
        level == "high_risk" || airTemp >= 42 -> "HIGH"
        level == "elevated" || airTemp >= 36 -> "ELEVATED"
        else -> "LOW"
    }

    data class EnvironmentReading(
        val airTemp: Double,
        val groundTemp: Double,
        val humidity: Double,
        val windKmh: Double,
        val visibilityKm: Double,
        val dust: Double?,
        val condition: String,
        val summary: String,
        val status: String,
        val timestamp: String?
    )

    fun environment(payload: JSONObject?): EnvironmentReading {
        val map = measurementMap(payload)
        val airTemp = map.at("air_temperature") ?: 32.0
        val irradiance = map.at("solar_irradiance")
        val dust = map.at("dust_concentration")
        return EnvironmentReading(
            airTemp = airTemp.rounded(),
            groundTemp = groundTempFor(airTemp, irradiance),
            humidity = (map.at("humidity") ?: 18.0).rounded(),
            windKmh = ((map.at("wind_speed") ?: 2.5) * MPS_TO_KMH).rounded(),
            visibilityKm = visibilityForDust(dust),
            dust = dust,
            condition = payload?.str("condition") ?: "sunny",
            summary = payload?.str("summary") ?: "",
            status = payload?.str("overall_status") ?: "nominal",
            timestamp = payload?.str("timestamp")
        )
    }

    // ------------------------------------------------------------------- health
    data class Vitals(
        val heartRate: Int,
        val bodyTemp: Double,
        val spo2: Double?,
        val hydration: Double?,
        val respiration: Double?,
        val level: String,
        val activity: String,
        val timestamp: String?
    )

    fun vitals(payload: JSONObject?): Vitals {
        val map = measurementMap(payload)
        return Vitals(
            heartRate = (map.at("heart_rate") ?: 78.0).roundToInt(),
            bodyTemp = (map.at("body_temperature") ?: 36.8).rounded(),
            spo2 = map.at("spo2"),
            hydration = map.at("hydration"),
            respiration = map.at("respiration_rate"),
            level = payload?.str("level") ?: "nominal",
            activity = payload?.str("activity") ?: "walking",
            timestamp = payload?.str("timestamp")
        )
    }

    // ------------------------------------------------------------------ alerts
    fun alerts(payload: JSONObject?): List<MissionAlert> =
        payload?.array("items")?.map { alert ->
            MissionAlert(
                id = alert.str("id") ?: "",
                severity = (alert.str("severity") ?: "info").uppercase(),
                source = alert.obj("source")?.let { it.str("name") ?: it.str("id") } ?: "System",
                message = alert.str("message") ?: alert.str("title") ?: "",
                time = alert.str("triggered_at")?.let { clockOf(it) } ?: "",
                acknowledged = alert.obj("acknowledged")?.let { !it.isNull("at") } ?: false
            )
        } ?: emptyList()

    // --------------------------------------------------------------- checklists
    /**
     * GET /checklists -> one flat row per backend item, tagged with the item and
     * checklist ids so a checkbox toggle can PATCH the right resource.
     */
    fun checklistItems(payload: JSONObject?): List<ChecklistItem> {
        val rows = mutableListOf<ChecklistItem>()
        payload?.array("items")?.forEach { checklist ->
            val checklistId = checklist.str("id") ?: return@forEach
            val category = (checklist.str("type") ?: "field").replace('_', ' ').uppercase()
            checklist.array("items").forEach { item ->
                val itemId = item.str("id") ?: return@forEach
                rows += ChecklistItem(
                    id = itemId,
                    category = category,
                    title = item.str("label") ?: itemId,
                    detail = if (item.bool("required") == true) "Required" else "Optional",
                    priority = if (item.bool("required") == true) "HIGH" else "MED",
                    completed = item.bool("done") ?: false,
                    note = item.str("note") ?: "",
                    apiItemId = itemId,
                    apiChecklistId = checklistId
                )
            }
        }
        return rows
    }

    // ---------------------------------------------------------------- readiness
    fun readiness(payload: JSONObject?): Readiness? {
        payload ?: return null
        return Readiness(
            ready = payload.bool("ready") ?: false,
            sortie = payload.str("sortie") ?: "long",
            summary = payload.str("summary") ?: "",
            checks = payload.int("required_items") ?: 0,
            passing = payload.int("ready_items") ?: 0,
            blocking = payload.arrayOfString("blocking")
        )
    }

    // ------------------------------------------------------------------ systems
    /** Backend health words -> the grid's dot/colour vocabulary. */
    private fun stateFor(status: String?): String = when (status) {
        "online", "nominal", "ok" -> "ok"
        "degraded", "low", "maintenance", "weak" -> "watch"
        "offline", "critical" -> "alert"
        else -> "ready"
    }

    private fun metricValue(item: JSONObject, name: String): Double? =
        item.array("metrics").firstOrNull { it.optString("metric") == name }?.num("value")

    /** The four camp cards the backend can justify from one overview pull. */
    fun campSystems(
        overview: JSONObject?,
        energy: JSONObject?,
        water: JSONObject?,
        infrastructure: JSONObject?
    ): List<SystemStatus> {
        val infra = infrastructure?.array("items") ?: emptyList()
        val shelters = infra.filter { it.str("type") == "shelter" }
        val comms = infra.firstOrNull { it.str("type") == "communication" }
        val habitatDegraded = shelters.firstOrNull { it.str("status") != "online" }
        val habitatTemp = shelters.firstNotNullOfOrNull { metricValue(it, "internal_temperature") }

        val batteryPercent = energy?.obj("battery")?.int("percent")
            ?: overview?.obj("energy")?.int("battery_percent") ?: 0
        val solarW = energy?.obj("solar")?.int("output_w")
            ?: overview?.obj("energy")?.int("solar_output_w") ?: 0
        val windW = energy?.obj("wind")?.int("output_w") ?: 0
        val autonomy = energy?.num("autonomy_hours") ?: 0.0

        val reserve = water?.array("tanks")?.firstOrNull()?.int("percent")
            ?: overview?.obj("water")?.int("reserve_percent") ?: 0
        val reserveL = water?.int("total_reserve_l") ?: 0
        val daysLeft = water?.int("days_remaining") ?: overview?.obj("water")?.int("days_remaining") ?: 0

        val signal = comms?.let { metricValue(it, "signal_strength") }
        val commsPercent = if (signal != null) {
            ((signal + 100) * 5).roundToInt().coerceIn(0, 100)
        } else if (comms != null) 60 else 0

        return listOf(
            SystemStatus(
                id = "energy",
                label = "ENERGY",
                value = "$batteryPercent%",
                state = stateFor(energy?.str("status") ?: overview?.obj("energy")?.str("status")),
                detail = "Solar $solarW W · wind $windW W · autonomy ${autonomy.rounded()} h"
            ),
            SystemStatus(
                id = "water",
                label = "WATER",
                value = "$reserve%",
                state = stateFor(water?.str("status") ?: overview?.obj("water")?.str("status")),
                detail = "$reserveL L stored · $daysLeft days left"
            ),
            SystemStatus(
                id = "habitat",
                label = "HABITAT",
                value = if (habitatDegraded != null) "DEGRADED" else "SEALED",
                state = stateFor(habitatDegraded?.str("status") ?: "online"),
                detail = if (habitatTemp != null) {
                    "Interior ${habitatTemp.rounded()} °C · ${shelters.size} shelter node(s)"
                } else {
                    "Shelter reporting nominal"
                }
            ),
            SystemStatus(
                id = "comms",
                label = "COMMS",
                value = if (comms == null) "NO LINK" else "$commsPercent%",
                state = stateFor(comms?.str("status")),
                detail = if (comms != null) {
                    "Satellite link ${comms.str("status")} · ${signal?.roundToInt() ?: "—"} dBm"
                } else {
                    "No communication node reporting"
                }
            )
        )
    }

    /** Security and robot cards, joined from the `/map` robot pins. */
    fun mapSystems(robots: List<JSONObject>, securityContacts: Int): List<SystemStatus> {
        fun robotCard(role: String, label: String, systemId: String): SystemStatus {
            val robot = robots.firstOrNull { it.str("role") == role }
            val battery = robot?.int("battery_percent") ?: 0
            val state = when {
                robot == null -> "alert"
                robot.str("status") == "offline" -> "alert"
                robot.str("status") == "degraded" || battery < 25 -> "watch"
                else -> "ok"
            }
            val mode = when (robot?.str("mode")) {
                "follow" -> "Following the explorer"
                "returning" -> "Returning to camp"
                "manual" -> "Under manual control"
                "idle" -> "Docked and standing by"
                null -> if (role == "patrol") "Patrolling the perimeter" else "Standing by"
                else -> robot.str("mode")!!.replace('_', ' ')
            }
            val distanceKm = (robot?.int("distance_to_camp_m") ?: 0) / 1000.0
            return SystemStatus(
                id = systemId,
                label = label,
                value = if (robot == null) "NO LINK" else "$battery%",
                state = state,
                detail = if (robot == null) {
                    "No telemetry"
                } else {
                    "$mode · $battery% battery · ${"%.2f".format(distanceKm)} km from camp"
                }
            )
        }

        val security = SystemStatus(
            id = "security",
            label = "SECURITY",
            value = if (securityContacts == 0) "CLEAR" else "$securityContacts CONTACT",
            state = if (securityContacts == 0) "ok" else "watch",
            detail = if (securityContacts == 0) {
                "All sectors armed · 0 contacts"
            } else {
                "$securityContacts active wildlife/security alert(s) · patrol holding"
            }
        )

        return listOf(
            security,
            robotCard("transport_mule", "QRX16", "qrx16"),
            robotCard("patrol", "CH2019", "ch2019")
        )
    }

    // ---------------------------------------------------------------------- map
    data class MapModel(
        val position: Coordinates?,
        val points: List<MapPoint>,
        val legs: List<RouteLeg>,
        val robots: List<JSONObject>,
        val storm: StormState?
    )

    /**
     * GET /map -> the explorer fix, every pin, the per-leg route and the storm cell.
     * Pins keep the backend's `kind` vocabulary so the map styles them generically.
     */
    fun map(payload: JSONObject): MapModel {
        val explorer = payload.obj("explorer")
        val explorerLat = explorer?.num("lat")
        val explorerLon = explorer?.num("lon")
        val explorerPosition = if (explorerLat != null && explorerLon != null) {
            Coordinates(explorerLat, explorerLon, "EXPLORER")
        } else {
            null
        }

        fun pins(listKey: String, fallbackKind: String): List<MapPoint> =
            payload.array(listKey).mapNotNull { pin ->
                val lat = pin.num("lat") ?: return@mapNotNull null
                val lon = pin.num("lon") ?: return@mapNotNull null
                MapPoint(
                    id = pin.str("id") ?: "$listKey-$lat-$lon",
                    name = pin.str("name") ?: "",
                    kind = pin.str("kind") ?: fallbackKind,
                    latitude = lat,
                    longitude = lon,
                    detail = pin.str("description") ?: pin.str("type")?.replace('_', ' ') ?: "",
                    state = when {
                        pin.bool("reached") == true -> "ok"
                        pin.str("severity") != null -> when (pin.str("severity")) {
                            "critical" -> "alert"
                            "warning" -> "watch"
                            else -> "ready"
                        }
                        else -> stateFor(pin.str("status"))
                    },
                    reached = pin.bool("reached") ?: false
                )
            }

        val route = payload.obj("route")

        // Each leg is [start, own waypoints...]; the start is the previous leg's last
        // point, which is why the loop carries `start` across iterations.
        val legs = mutableListOf<RouteLeg>()
        var start: Coordinates? = null
        route?.array("legs")?.forEach { leg ->
            val points = mutableListOf<Coordinates>()
            start?.let { points += it }
            leg.array("waypoints").forEach { waypoint ->
                val lat = waypoint.num("lat") ?: return@forEach
                val lon = waypoint.num("lon") ?: return@forEach
                val point = Coordinates(lat, lon, waypoint.str("name") ?: "")
                points += point
                start = point
            }
            if (points.size > 1) {
                legs += RouteLeg(points, leg.str("status") ?: "planned")
            }
        }

        val points = buildList {
            addAll(pins("habitat", "habitat"))
            addAll(pins("infrastructure", "infrastructure"))
            addAll(pins("helipad", "helipad"))
            addAll(pins("robots", "robot"))
            addAll(
                route?.array("waypoints")?.mapNotNull { waypoint ->
                    val lat = waypoint.num("lat") ?: return@mapNotNull null
                    val lon = waypoint.num("lon") ?: return@mapNotNull null
                    MapPoint(
                        id = waypoint.str("id") ?: "",
                        name = waypoint.str("name") ?: "",
                        kind = "waypoint",
                        latitude = lat,
                        longitude = lon,
                        state = if (waypoint.bool("reached") == true) "ok" else "ready",
                        reached = waypoint.bool("reached") ?: false
                    )
                } ?: emptyList()
            )
            addAll(pins("alerts", "alert"))
            explorerPosition?.let {
                add(
                    MapPoint(
                        id = "explorer",
                        name = "EXPLORER",
                        kind = "explorer",
                        latitude = it.latitude,
                        longitude = it.longitude,
                        detail = explorer?.int("distance_to_camp_m")?.let { d -> "$d m from camp" } ?: ""
                    )
                )
            }
        }

        return MapModel(
            position = explorerPosition,
            points = points,
            legs = legs,
            robots = payload.array("robots"),
            storm = storm(payload.obj("storm"))
        )
    }

    fun storm(payload: JSONObject?): StormState? {
        payload ?: return null
        val lat = payload.num("lat") ?: return null
        val lon = payload.num("lon") ?: return null
        return StormState(
            active = payload.bool("active") ?: false,
            latitude = lat,
            longitude = lon,
            radiusM = payload.int("radius_m") ?: payload.int("accuracy_m") ?: 2500,
            intensity = payload.num("intensity") ?: 0.0,
            headingDeg = payload.num("heading_deg") ?: 0.0,
            speedMps = payload.num("speed_mps") ?: 0.0,
            distanceToCampM = payload.int("distance_to_camp_m") ?: 0,
            etaCamp = payload.str("eta_camp"),
            overhead = payload.bool("overhead") ?: false
        )
    }

    // ------------------------------------------------------------------- trend
    /**
     * `/environment/history` and `/health/history` share one columnar shape but are
     * separate streams. Merge them on timestamp so one chart shows both curves.
     */
    fun trend(environmentHistory: JSONObject?, healthHistory: JSONObject?): List<TrendPoint> {
        class Row(var air: Float? = null, var heart: Float? = null)

        val rows = sortedMapOf<String, Row>()
        environmentHistory?.array("items")?.forEach { item ->
            val timestamp = item.str("timestamp") ?: return@forEach
            val values = item.obj("values") ?: return@forEach
            rows.getOrPut(timestamp) { Row() }.air = values.num("air_temperature")?.toFloat()
        }
        healthHistory?.array("items")?.forEach { item ->
            val timestamp = item.str("timestamp") ?: return@forEach
            val values = item.obj("values") ?: return@forEach
            rows.getOrPut(timestamp) { Row() }.heart = values.num("heart_rate")?.toFloat()
        }

        return rows.entries
            // Drop empty buckets rather than plotting a false 0 °C dip.
            .filter { (_, row) -> row.air != null || row.heart != null }
            .takeLast(60)
            .map { (timestamp, row) ->
                // The chart plots temperature; heart rate is the fallback so a
                // health-only backend still draws something.
                TrendPoint(label = clockOf(timestamp), timestamp = timestamp, value = row.air ?: row.heart!!)
            }
    }

    // ------------------------------------------------------------------- clock
    /** `2026-12-03T10:15:00Z` -> `10:15 UTC`. Falls back to the raw string. */
    fun clockOf(isoTimestamp: String): String {
        val time = isoTimestamp.substringAfter('T', "")
        if (time.length < 5) return isoTimestamp
        return "${time.substring(0, 5)} UTC"
    }

    /** `2026-12-03T10:15:00Z` -> `10:15:00`. */
    fun secondsOf(isoTimestamp: String): String {
        val time = isoTimestamp.substringAfter('T', "")
        if (time.length < 8) return isoTimestamp
        return time.substring(0, 8)
    }
}
