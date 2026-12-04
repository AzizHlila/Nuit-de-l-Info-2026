package com.namib.explorer.ui.simulation

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.github.mikephil.charting.components.Description
import com.github.mikephil.charting.components.XAxis
import com.github.mikephil.charting.data.Entry
import com.github.mikephil.charting.data.LineData
import com.github.mikephil.charting.data.LineDataSet
import com.namib.explorer.R
import com.namib.explorer.data.SimulationEvent
import com.namib.explorer.data.models.FeedMode
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.data.models.TrendPoint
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
        binding.telemetryChart.apply {
            description = Description().apply { text = "" }
            setNoDataText("Waiting for telemetry stream")
            setNoDataTextColor(Color.LTGRAY)
            axisLeft.textColor = Color.LTGRAY
            axisRight.isEnabled = false
            xAxis.textColor = Color.LTGRAY
            xAxis.position = XAxis.XAxisPosition.BOTTOM
            legend.textColor = Color.LTGRAY
            setTouchEnabled(true)
        }
    }

    private fun render(state: MissionState) {
        binding.chartTitle.text = when (state.feedMode) {
            FeedMode.LIVE -> "LIVE TELEMETRY // AIR TEMP, LAST 60 SAMPLES"
            FeedMode.PROBING -> "TELEMETRY // CONNECTING"
            FeedMode.MOCK -> "SIMULATED TELEMETRY // LOCAL SEED"
        }
        renderChart(state.trend)
        binding.eventLog.text = if (state.events.isEmpty()) {
            "No events yet."
        } else {
            state.events.joinToString("\n") { event ->
                "${event.time}  ${event.severity.uppercase()}  ${event.title}\n          ${event.detail}"
            }
        }
    }

    /**
     * The old chart plotted six unrelated readings at x = 0..5, which looked like a
     * trend but was a single snapshot. This plots `/environment/history`, so the
     * line is an actual series over time.
     */
    private fun renderChart(trend: List<TrendPoint>) {
        if (trend.isEmpty()) {
            binding.telemetryChart.clear()
            binding.telemetryChart.invalidate()
            return
        }

        val entries = trend.mapIndexed { index, point -> Entry(index.toFloat(), point.value) }
        val dataSet = LineDataSet(entries, "AIR TEMP °C").apply {
            color = Color.rgb(245, 158, 11)
            setCircleColor(Color.rgb(56, 189, 248))
            lineWidth = 2.5f
            circleRadius = 3f
            setDrawValues(false)
            setDrawFilled(true)
            fillColor = Color.rgb(120, 72, 20)
            mode = LineDataSet.Mode.CUBIC_BEZIER
        }
        binding.telemetryChart.data = LineData(dataSet)
        binding.telemetryChart.invalidate()
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
