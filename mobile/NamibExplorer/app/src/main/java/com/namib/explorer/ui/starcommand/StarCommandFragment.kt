package com.namib.explorer.ui.starcommand

import android.os.Bundle
import android.view.View
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.recyclerview.widget.LinearLayoutManager
import com.namib.explorer.R
import com.namib.explorer.data.models.MissionState
import com.namib.explorer.databinding.FragmentStarCommandBinding
import com.namib.explorer.ui.common.AlertAdapter
import com.namib.explorer.ui.common.StateFragment
import kotlinx.coroutines.launch

class StarCommandFragment : StateFragment(R.layout.fragment_star_command) {
    private var _binding: FragmentStarCommandBinding? = null
    private val binding get() = _binding!!
    private lateinit var alertsAdapter: AlertAdapter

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
        binding.missionSync.text = if (state.isOnline) "LINKED // ${state.syncTime}" else "OFFLINE // QUEUED"
        binding.groundTemperature.text = "${telemetry.groundTemperature}°C"
        binding.airTemperature.text = "${telemetry.airTemperature}°C"
        binding.humidity.text = "${telemetry.humidity}%"
        binding.windSpeed.text = "${telemetry.windSpeed} km/h"
        binding.explorerStatus.text = state.explorerStatus
        binding.explorerStatus.setTextColor(ContextCompat.getColor(requireContext(), statusColor(state.explorerStatus)))
        binding.vigilance.text = "VIGILANCE // ${state.vigilance}"
        binding.vigilance.setTextColor(ContextCompat.getColor(requireContext(), riskColor(telemetry.heatRisk)))
        binding.explorerPosition.text = "${state.position.label}  ${state.position.formatted}"
        binding.batteryLevel.text = "${telemetry.battery}%"
        binding.waterLevel.text = "${telemetry.water}%"
        binding.energyLevel.text = "${telemetry.energy}%"
        binding.batteryLevel.setTextColor(ContextCompat.getColor(requireContext(), reserveColor(telemetry.battery)))
        binding.waterLevel.setTextColor(ContextCompat.getColor(requireContext(), reserveColor(telemetry.water)))
        binding.energyLevel.setTextColor(ContextCompat.getColor(requireContext(), reserveColor(telemetry.energy)))
        binding.heatRisk.text = "HEATSTROKE RISK // ${telemetry.heatRisk}"
        binding.heatRisk.setTextColor(ContextCompat.getColor(requireContext(), riskColor(telemetry.heatRisk)))
        val urgent = state.alerts.firstOrNull { !it.acknowledged }
        binding.urgentAlertCard.visibility = if (urgent == null) View.GONE else View.VISIBLE
        if (urgent != null) {
            binding.urgentAlertText.text = "${urgent.source} // ${urgent.message}"
            binding.urgentAlertTime.text = urgent.time
        }
        alertsAdapter.submitList(state.alerts)
    }

    private fun statusColor(status: String): Int = when (status) {
        "ACTIVE" -> R.color.green_500
        "NO MOVEMENT" -> R.color.red_500
        else -> R.color.amber_500
    }

    private fun riskColor(risk: String): Int = when (risk) {
        "CRITICAL" -> R.color.red_500
        "ELEVATED", "HEAT LOAD" -> R.color.amber_400
        else -> R.color.green_500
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
