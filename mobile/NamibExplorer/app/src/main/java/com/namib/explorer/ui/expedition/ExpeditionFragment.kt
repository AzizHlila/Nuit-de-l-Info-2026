package com.namib.explorer.ui.expedition

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.namib.explorer.R
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.databinding.FragmentExpeditionBinding
import com.namib.explorer.databinding.ItemSystemBinding
import com.namib.explorer.ui.common.StateFragment
import kotlinx.coroutines.launch
import org.osmdroid.config.Configuration
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import org.osmdroid.views.overlay.Polygon
import org.osmdroid.views.overlay.Polyline

class ExpeditionFragment : StateFragment(R.layout.fragment_expedition) {
    private var _binding: FragmentExpeditionBinding? = null
    private val binding get() = _binding!!
    private val explorerBase = GeoPoint(-24.7312, 15.2748)

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        _binding = FragmentExpeditionBinding.bind(view)
        Configuration.getInstance().load(requireContext(), requireContext().getSharedPreferences("osmdroid", 0))
        binding.mapView.setTileSource(TileSourceFactory.MAPNIK)
        binding.mapView.setMultiTouchControls(true)
        binding.mapView.controller.setZoom(8.4)
        binding.mapView.controller.setCenter(explorerBase)
        binding.centerMap.setOnClickListener { binding.mapView.controller.animateTo(explorerBase) }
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
        binding.gpsReadout.text = "GPS STATUS // SIMULATED // ${state.position.formatted} // ${state.syncTime}"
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
                "ready" -> R.color.amber_400
                else -> R.color.green_500
            }
            systemBinding.systemDot.setBackgroundColor(ContextCompat.getColor(requireContext(), color))
            systemBinding.systemValue.setTextColor(ContextCompat.getColor(requireContext(), color))
            binding.systemsGrid.addView(systemBinding.root)
        }
    }

    private fun renderMap(state: MissionState) {
        val map = binding.mapView
        map.overlays.clear()
        if (state.showRoute) {
            val completedRoute = Polyline().apply {
                outlinePaint.color = Color.rgb(245, 158, 11)
                outlinePaint.strokeWidth = 8f
                setPoints(listOf(GeoPoint(-24.7312, 15.2748), GeoPoint(-24.7550, 15.4050), GeoPoint(-24.7900, 15.5600)))
            }
            map.overlays.add(completedRoute)
            val plannedRoute = Polyline().apply {
                outlinePaint.color = Color.rgb(56, 189, 248)
                outlinePaint.strokeWidth = 5f
                setPoints(listOf(GeoPoint(-24.7900, 15.5600), GeoPoint(-24.8140, 15.7050), GeoPoint(-24.8400, 15.8300)))
            }
            map.overlays.add(plannedRoute)
        }
        addMarker(map, GeoPoint(state.position.latitude, state.position.longitude), "EXPLORER // SIMULATED", "Current simulated GPS position")
        if (state.showWaypoints) {
            addMarker(map, GeoPoint(-24.7312, 15.2748), "BASE HABITAT", "Sealed habitat and mission control")
            addMarker(map, GeoPoint(-24.8400, 15.8300), "HELISURFACE", "Emergency landing surface // simulated")
            addMarker(map, GeoPoint(-24.7700, 15.4500), "WATER STATION", "Reserve water cache // simulated")
        }
        if (state.showEquipment) {
            addMarker(map, GeoPoint(-24.7200, 15.3200), "QRX16", "Automated 4x4 rover // ${state.systems.first { it.id == "qrx16" }.value}")
            addMarker(map, GeoPoint(-24.7450, 15.2300), "CH2019", "Perimeter sensor robot // ${state.systems.first { it.id == "ch2019" }.value}")
            addMarker(map, GeoPoint(-24.7050, 15.2900), "SOLAR ARRAY", "Primary energy installation // simulated")
        }
        if (state.stormActive) {
            val hazard = Polygon().apply {
                points = listOf(GeoPoint(-24.70, 15.20), GeoPoint(-24.70, 15.55), GeoPoint(-24.90, 15.55), GeoPoint(-24.90, 15.20))
                fillPaint.color = Color.argb(65, 239, 68, 68)
                outlinePaint.color = Color.rgb(239, 68, 68)
                outlinePaint.strokeWidth = 3f
            }
            map.overlays.add(hazard)
        }
        map.invalidate()
    }

    private fun addMarker(map: MapView, point: GeoPoint, title: String, snippet: String) {
        map.overlays.add(Marker(map).apply {
            position = point
            setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM)
            this.title = title
            this.snippet = snippet
        })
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
