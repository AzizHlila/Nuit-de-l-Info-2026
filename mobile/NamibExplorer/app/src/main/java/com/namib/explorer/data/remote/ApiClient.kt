package com.namib.explorer.data.remote

import com.namib.explorer.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** A failed API call: either a transport error (status 0) or a non-2xx response. */
class ApiException(
    message: String,
    val status: Int = 0,
    val code: String = "network_error",
    cause: Throwable? = null
) : IOException(message, cause)

/**
 * Thin HTTP client for the explorer API (`backend/API_SPEC.md`).
 *
 * The whole surface is GET / POST / PATCH with a uniform error envelope, so the
 * platform's [HttpURLConnection] is enough — no OkHttp, no Retrofit, no JSON binding
 * library. That keeps the build dependency-free apart from osmdroid and the chart.
 *
 * Base URL comes from BuildConfig, so pointing the app at a laptop or a LAN box is a
 * Gradle property (`-PnamibApiBaseUrl=...`), not a code change.
 */
class ApiClient(private val baseUrl: String = BuildConfig.API_BASE_URL) {

    /**
     * True when the backend answers `GET /system/health`. This is the one probe that
     * decides live vs. offline, mirroring the web app's `probeBackend`.
     */
    suspend fun probe(): Boolean = try {
        get("/system/health")
        true
    } catch (error: ApiException) {
        // A 4xx/5xx still proves something is listening; only a transport failure
        // means "no backend".
        error.status != 0
    }

    suspend fun get(path: String, query: Map<String, String?> = emptyMap()): JSONObject =
        execute("GET", path, query, null)

    suspend fun post(path: String, body: JSONObject? = null): JSONObject =
        execute("POST", path, emptyMap(), body ?: JSONObject())

    suspend fun patch(path: String, body: JSONObject): JSONObject =
        execute("PATCH", path, emptyMap(), body)

    private suspend fun execute(
        method: String,
        path: String,
        query: Map<String, String?>,
        body: JSONObject?
    ): JSONObject = withContext(Dispatchers.IO) {
        val connection = try {
            open(method, path, query)
        } catch (error: IOException) {
            throw ApiException("Backend unreachable.", cause = error)
        }

        try {
            if (body != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                connection.outputStream.use { it.write(body.toString().toByteArray()) }
            }

            val status = connection.responseCode
            val text = (if (status in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()
                ?.use { it.readText() }
                .orEmpty()

            if (status !in 200..299) {
                // Error envelope: { error: { code, message, details }, request_id, timestamp }
                val error = runCatching { JSONObject(text).optJSONObject("error") }.getOrNull()
                throw ApiException(
                    message = error?.optString("message").orEmpty()
                        .ifEmpty { "Request failed with $status." },
                    status = status,
                    code = error?.optString("code").orEmpty().ifEmpty { "http_error" }
                )
            }
            if (text.isBlank()) JSONObject() else JSONObject(text)
        } catch (error: ApiException) {
            throw error
        } catch (error: IOException) {
            throw ApiException("Backend unreachable.", cause = error)
        } finally {
            connection.disconnect()
        }
    }

    private fun open(method: String, path: String, query: Map<String, String?>): HttpURLConnection {
        val suffix = query.entries
            .filter { !it.value.isNullOrEmpty() }
            .joinToString("&") { (key, value) ->
                "${URLEncoder.encode(key, "UTF-8")}=${URLEncoder.encode(value!!, "UTF-8")}"
            }
        val url = "${baseUrl.trimEnd('/')}/api/v1$path" + if (suffix.isEmpty()) "" else "?$suffix"

        return (URL(url).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            // Short timeouts: the cockpit falls back to the local simulation rather
            // than hanging on a dead backend.
            connectTimeout = 4_000
            readTimeout = 8_000
            setRequestProperty("Accept", "application/json")
            useCaches = false
        }
    }
}
