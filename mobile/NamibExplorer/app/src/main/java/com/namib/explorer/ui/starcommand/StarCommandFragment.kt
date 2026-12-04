package com.namib.explorer.ui.starcommand

import android.os.Bundle
import android.view.View
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.recyclerview.widget.LinearLayoutManager
import com.namib.explorer.R
import com.namib.explorer.data.models.FeedMode
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.databinding.FragmentStarCommandBinding
import com.namib.explorer.ui.common.AlertAdapter
import com.namib.explorer.ui.common.StateFragment
import kotlinx.coroutines.launch

class StarCommandFragment : StateFragment(R.layout.fragment_star_command) {
    private var _binding: FragmentStarCommandBinding? = null
    private val binding get() = _binding!!
    private lateinit var alertsAdapter: AlertAdapter

    /** Guards the one-shot toast so a repeated error does not fire on every tick. */
    private var shownError: String? = null

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        _binding = FragmentStarCommandBinding.bind(view)
        alertsAdapter = AlertAdapter { viewModel.acknowledgeAlert(it.id) }
        binding.alertsList.layoutManager = LinearLayoutManager(requireContext())
        binding.alertsList.adapter = alertsAdapter
        binding.roverReturn.setOnClickListener { viewModel.roverCommand("RETURN TO CAMP") }
        binding.roverLoad.setOnClickListener { viewModel.roverCommand("LOAD MODE") }
        binding.checkInButton.setOnClickListener { viewModel.checkIn() }
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.missionState.collect { render(it) }
            }
        }
    }

    private fun render(state: MissionState) {
        val telemetry = state.telemetry
        binding.missionClock.text = state.missionClock
        binding.missionName.text = "MISSION // ${state.missionName}"
        binding.missionSync.text = when (state.feedMode) {
            FeedMode.LIVE -> "LINKED // ${state.syncTime}"
            FeedMode.PROBING -> "CONNECTING…"
            FeedMode.MOCK -> "SIMULATED // LOCAL"
        }
        binding.groundTemperature.text = "${telemetry.groundTemperature}°C"
        binding.airTemperature.text = "${telemetry.airTemperature}°C"
        binding.humidity.text = "${telemetry.humidity}%"
        binding.windSpeed.text = "${telemetry.windSpeed} km/h"

        binding.explorerStatus.text = state.explorerStatus
        binding.explorerStatus.setTextColor(color(statusColor(state.explorerStatus)))
        binding.vigilance.text = "VIGILANCE // ${state.vigilance}"
        binding.vigilance.setTextColor(color(riskColor(state.vigilanceLevel)))
        binding.explorerPosition.text = "${state.position.label}  ${state.position.formatted}"

        // Battery is the explorer's kit; water and energy are camp reserves. They come
        // from three different endpoints, which is why they used to be frozen.
        binding.batteryLevel.text = "${telemetry.battery}%"
        binding.waterLevel.text = "${telemetry.water}%"
        binding.energyLevel.text = "${telemetry.energy}%"
        binding.batteryLevel.setTextColor(color(reserveColor(telemetry.battery)))
        binding.waterLevel.setTextColor(color(reserveColor(telemetry.water)))
        binding.energyLevel.setTextColor(color(reserveColor(telemetry.energy)))

        binding.heatRisk.text = "HEATSTROKE RISK // ${telemetry.heatRisk}"
        binding.heatRisk.setTextColor(color(riskColor(heatRiskLevel(telemetry.heatRisk))))

        val urgent = state.alerts.firstOrNull { !it.acknowledged }
        binding.urgentAlertCard.visibility = if (urgent == null) View.GONE else View.VISIBLE
        if (urgent != null) {
            binding.urgentAlertText.text = "${urgent.source} // ${urgent.message}"
            binding.urgentAlertTime.text = urgent.time
        }
        alertsAdapter.submitList(state.alerts)

        val error = state.lastError
        if (error != null && error != shownError) {
            shownError = error
            Toast.makeText(requireContext(), error, Toast.LENGTH_LONG).show()
            viewModel.dismissError()
        }
    }

    private fun color(id: Int): Int = ContextCompat.getColor(requireContext(), id)

    private fun statusColor(status: String): Int = when (status) {
        "ACTIVE" -> R.color.green_500
        "NO MOVEMENT", "NO RESPONSE" -> R.color.red_500
        else -> R.color.amber_500
    }

    /** Backend health levels: nominal / elevated / high_risk / critical. */
    private fun riskColor(level: String): Int = when (level) {
        "critical" -> R.color.red_500
        "high_risk" -> R.color.amber_500
        "elevated" -> R.color.amber_400
        else -> R.color.green_500
    }

    private fun heatRiskLevel(risk: String): String = when (risk) {
        "CRITICAL" -> "critical"
        "HIGH" -> "high_risk"
        "ELEVATED" -> "elevated"
        else -> "nominal"
    }

    private fun reserveColor(value: Int): Int = when {
        value < 25 -> R.color.red_500
        value < 50 -> R.color.amber_400
        else -> R.color.green_500
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
