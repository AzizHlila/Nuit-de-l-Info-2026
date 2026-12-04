package com.namib.explorer.ui.simulation

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.github.mikephil.charting.components.Description
import com.github.mikephil.charting.data.Entry
import com.github.mikephil.charting.data.LineData
import com.github.mikephil.charting.data.LineDataSet
import com.namib.explorer.R
import com.namib.explorer.data.SimulationEvent
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.databinding.FragmentSimulationBinding
import com.namib.explorer.ui.common.StateFragment
import kotlinx.coroutines.launch

class SimulationFragment : StateFragment(R.layout.fragment_simulation) {
    private var _binding: FragmentSimulationBinding? = null
    private val binding get() = _binding!!

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        _binding = FragmentSimulationBinding.bind(view)
        configureChart()
        binding.simNormal.setOnClickListener { viewModel.simulate(SimulationEvent.NORMAL) }
        binding.simHeat.setOnClickListener { viewModel.simulate(SimulationEvent.EXTREME_HEAT) }
        binding.simStorm.setOnClickListener { viewModel.simulate(SimulationEvent.STORM) }
        binding.simSnake.setOnClickListener { viewModel.simulate(SimulationEvent.SNAKE) }
        binding.simBattery.setOnClickListener { viewModel.simulate(SimulationEvent.LOW_BATTERY) }
        binding.simInactive.setOnClickListener { viewModel.simulate(SimulationEvent.INACTIVITY) }
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.missionState.collect { render(it) }
            }
        }
    }

    private fun configureChart() {
        binding.telemetryChart.description = Description().apply { text = "" }
        binding.telemetryChart.setNoDataText("Waiting for telemetry stream")
        binding.telemetryChart.setNoDataTextColor(Color.LTGRAY)
        binding.telemetryChart.axisLeft.textColor = Color.LTGRAY
        binding.telemetryChart.axisRight.isEnabled = false
        binding.telemetryChart.xAxis.textColor = Color.LTGRAY
        binding.telemetryChart.legend.textColor = Color.LTGRAY
        binding.telemetryChart.setTouchEnabled(false)
    }

    private fun render(state: MissionState) {
        val telemetry = state.telemetry
        val entries = listOf(
            Entry(0f, telemetry.groundTemperature.toFloat()),
            Entry(1f, telemetry.airTemperature.toFloat()),
            Entry(2f, telemetry.humidity.toFloat()),
            Entry(3f, telemetry.battery.toFloat()),
            Entry(4f, telemetry.water.toFloat()),
            Entry(5f, telemetry.energy.toFloat())
        )
        val dataSet = LineDataSet(entries, "LIVE PROFILE").apply {
            color = Color.rgb(245, 158, 11)
            setCircleColor(Color.rgb(56, 189, 248))
            lineWidth = 2.5f
            circleRadius = 4f
            setDrawValues(false)
            setDrawFilled(true)
            fillColor = Color.rgb(120, 72, 20)
            mode = LineDataSet.Mode.CUBIC_BEZIER
        }
        binding.telemetryChart.data = LineData(dataSet)
        binding.telemetryChart.invalidate()
        binding.eventLog.text = state.events.joinToString("\n") { event ->
            "${event.time}  ${event.severity.uppercase()}  ${event.title}\n          ${event.detail}"
        }
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
