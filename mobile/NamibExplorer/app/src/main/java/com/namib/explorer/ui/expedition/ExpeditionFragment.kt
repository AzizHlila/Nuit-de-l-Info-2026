package com.namib.explorer.ui.expedition

import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.View
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.namib.explorer.R
import com.namib.explorer.data.models.MapPoint
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.data.models.RouteLeg
import com.namib.explorer.databinding.FragmentExpeditionBinding
import com.namib.explorer.databinding.ItemSystemBinding
import com.namib.explorer.ui.common.StateFragment
import kotlinx.coroutines.launch
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import org.osmdroid.views.overlay.Polygon
import org.osmdroid.views.overlay.Polyline

class ExpeditionFragment : StateFragment(R.layout.fragment_expedition) {
    private var _binding: FragmentExpeditionBinding? = null
    private val binding get() = _binding!!

    private var lastRenderedPosition: GeoPoint? = null

    // Route status drives the stroke colour, so a walked leg visibly differs from
    // the one being walked and from the ones still ahead.
    private val routeColor = mapOf(
        "completed" to Color.rgb(245, 158, 11),
        "active" to Color.rgb(34, 197, 94),
        "planned" to Color.rgb(56, 189, 248)
    )
    private val routeWidth = mapOf("completed" to 8f, "active" to 10f, "planned" to 5f)

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        _binding = FragmentExpeditionBinding.bind(view)
        // osmdroid is configured in NamibApplication.onCreate(). Doing it here would
        // be too late: the MapView captured that config when it was inflated,
        // including the user agent the OSM tile server requires.
        binding.mapView.setTileSource(TileSourceFactory.MAPNIK)
        binding.mapView.setMultiTouchControls(true)
        binding.mapView.controller.setZoom(12.5)
        binding.centerMap.setOnClickListener {
            lastRenderedPosition?.let { binding.mapView.controller.animateTo(it) }
        }
        binding.toggleRoute.setOnClickListener { viewModel.toggleMapLayer("route") }
        binding.toggleEquipment.setOnClickListener { viewModel.toggleMapLayer("equipment") }
        binding.toggleWaypoints.setOnClickListener { viewModel.toggleMapLayer("waypoints") }
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.missionState.collect { render(it) }
            }
        }
    }

    private fun render(state: MissionState) {
        binding.gpsReadout.text = buildString {
            append("GPS // ${state.uncertaintyLabel} // ${state.position.formatted} // ${state.syncTime}")
            state.storm?.takeIf { it.active }?.let { storm ->
                append("\nSTORM // ${storm.distanceToCampM / 1000}.${(storm.distanceToCampM % 1000) / 100} km ")
                append("// intensity ${(storm.intensity * 100).toInt()}%")
                if (storm.overhead) append(" // OVERHEAD")
            }
            state.readiness?.takeIf { !it.ready }?.let { readiness ->
                append("\nKIT // ${readiness.blocking.size} blocking item(s)")
            }
        }
        renderSystems(state)
        renderMap(state)
    }

    private fun renderSystems(state: MissionState) {
        binding.systemsGrid.removeAllViews()
        state.systems.forEach { system ->
            val systemBinding = ItemSystemBinding.inflate(layoutInflater, binding.systemsGrid, false)
            systemBinding.systemLabel.text = system.label
            systemBinding.systemValue.text = system.value
            val color = when (system.state) {
                "alert" -> R.color.red_500
                "watch" -> R.color.amber_400
                "ok" -> R.color.green_500
                else -> R.color.sky_400
            }
            systemBinding.systemDot.setBackgroundColor(ContextCompat.getColor(requireContext(), color))
            systemBinding.systemValue.setTextColor(ContextCompat.getColor(requireContext(), color))
            // The detail line is the difference between "64%" and "148 L stored, 5 days left".
            systemBinding.root.setOnClickListener {
                if (system.detail.isNotEmpty()) {
                    android.widget.Toast.makeText(requireContext(), system.detail, android.widget.Toast.LENGTH_LONG).show()
                }
            }
            binding.systemsGrid.addView(systemBinding.root)
        }
    }

    private fun renderMap(state: MissionState) {
        val map = binding.mapView
        map.overlays.clear()

        val explorerPoint = GeoPoint(state.position.latitude, state.position.longitude)
        lastRenderedPosition = explorerPoint

        if (state.showRoute) {
            state.routeLegs.forEach { leg -> map.overlays.add(polylineFor(leg)) }
        }

        if (state.showWaypoints) {
            state.mapPoints
                .filter { it.isStatic }
                .forEach { addMarker(map, it, pinColor(it)) }
        }

        if (state.showEquipment) {
            state.mapPoints
                .filter { it.kind == "robot" }
                .forEach { addMarker(map, it, pinColor(it)) }
        }

        // Active alerts are always drawn: hiding a snake sighting because the
        // "points" toggle is off would be the wrong trade.
        state.mapPoints
            .filter { it.kind == "alert" }
            .forEach { addMarker(map, it, pinColor(it)) }

        state.storm?.takeIf { it.active }?.let { storm ->
            map.overlays.add(
                Polygon().apply {
                    points = Polygon.pointsAsCircle(
                        GeoPoint(storm.latitude, storm.longitude),
                        storm.radiusM.toDouble()
                    )
                    fillPaint.color = Color.argb(60, 239, 68, 68)
                    outlinePaint.color = Color.rgb(239, 68, 68)
                    outlinePaint.strokeWidth = 3f
                }
            )
        }

        // The explorer is drawn last so it sits above every other overlay.
        addMarker(
            map,
            MapPoint(
                id = "explorer",
                name = if (state.feedMode == com.namib.explorer.data.models.FeedMode.LIVE) "EXPLORER // LIVE" else "EXPLORER // SIMULATED",
                kind = "explorer",
                latitude = state.position.latitude,
                longitude = state.position.longitude,
                detail = state.position.label
            ),
            Color.rgb(255, 255, 255)
        )

        // Centre on the explorer once, on the first fix. Recentring on every poll
        // would fight the operator panning the map; CENTER does that on demand.
        if (!centeredOnExplorer) {
            map.controller.setCenter(explorerPoint)
            centeredOnExplorer = true
        }

        map.invalidate()
    }

    private var centeredOnExplorer = false

    private val MapPoint.isStatic: Boolean
        get() = kind in setOf("habitat", "infrastructure", "helipad", "waypoint")

    private fun polylineFor(leg: RouteLeg): Polyline = Polyline().apply {
        outlinePaint.color = routeColor[leg.status] ?: routeColor.getValue("planned")
        outlinePaint.strokeWidth = routeWidth[leg.status] ?: 5f
        if (leg.status == "planned") outlinePaint.pathEffect = android.graphics.DashPathEffect(floatArrayOf(12f, 10f), 0f)
        setPoints(leg.points.map { GeoPoint(it.latitude, it.longitude) })
    }

    /**
     * Pin tint for the map. A degraded or offline asset keeps its own colour family
     * (amber/red) because that is the information the operator needs; anything
     * healthy is tinted by *kind*, so the legend swatches actually match what is
     * drawn. Without this, every healthy pin came out the same green and the legend
     * was describing colours that never appeared.
     */
    private fun pinColor(point: MapPoint): Int = when (point.state) {
        "alert" -> COLOR_ALERT
        "watch" -> COLOR_WATCH
        else -> when (point.kind) {
            "explorer" -> COLOR_EXPLORER
            "habitat" -> COLOR_HABITAT
            "helipad" -> COLOR_HELIPAD
            "robot" -> COLOR_ROBOT
            "waypoint" -> COLOR_WAYPOINT
            else -> COLOR_INFRASTRUCTURE
        }
    }

    private companion object {
        val COLOR_ALERT = Color.rgb(239, 68, 68)
        val COLOR_WATCH = Color.rgb(245, 158, 11)
        val COLOR_HABITAT = Color.rgb(34, 197, 94)
        val COLOR_INFRASTRUCTURE = Color.rgb(56, 189, 248)
        val COLOR_HELIPAD = Color.rgb(56, 189, 248)
        val COLOR_ROBOT = Color.rgb(20, 184, 166)
        val COLOR_WAYPOINT = Color.rgb(245, 158, 11)
        val COLOR_EXPLORER = Color.WHITE
    }

    private fun addMarker(map: MapView, point: MapPoint, tint: Int) {
        map.overlays.add(
            Marker(map).apply {
                position = GeoPoint(point.latitude, point.longitude)
                setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM)
                title = point.name
                snippet = point.detail
                // A small coloured disc per pin. Waypoints are square and the
                // helisurface is hollow so the three non-status kinds stay
                // distinguishable at a glance, matching their legend swatches.
                icon = GradientDrawable().apply {
                    shape = if (point.kind == "waypoint") {
                        GradientDrawable.RECTANGLE
                    } else {
                        GradientDrawable.OVAL
                    }
                    setSize(22, 22)
                    setColor(tint)
                    setStroke(2, Color.rgb(7, 12, 18))
                }
                setOnMarkerClickListener { _, _ ->
                    showInfoWindow()
                    true
                }
            }
        )
    }

    override fun onResume() {
        super.onResume()
        if (_binding != null) binding.mapView.onResume()
    }

    override fun onPause() {
        if (_binding != null) binding.mapView.onPause()
        super.onPause()
    }

    override fun onDestroyView() {
        if (_binding != null) binding.mapView.onDetach()
        super.onDestroyView()
        _binding = null
    }
}
