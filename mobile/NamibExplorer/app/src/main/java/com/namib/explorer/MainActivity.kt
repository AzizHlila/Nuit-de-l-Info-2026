package com.namib.explorer

import android.os.Bundle
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.fragment.app.Fragment
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.namib.explorer.data.models.FeedMode
import com.namib.explorer.databinding.ActivityMainBinding
import com.namib.explorer.ui.expedition.ExpeditionFragment
import com.namib.explorer.ui.protocols.ProtocolsFragment
import com.namib.explorer.ui.simulation.SimulationFragment
import com.namib.explorer.ui.starcommand.StarCommandFragment
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {
    private lateinit var binding: ActivityMainBinding
    private val viewModel: MainViewModel by viewModels {
        (application as NamibApplication).mainViewModelFactory
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)
        if (savedInstanceState == null) {
            showScreen(StarCommandFragment())
        }
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.missionState.collect { state ->
                    // Three distinct facts, not two: probing is neither linked nor
                    // offline, and the chip has to say which state the operator is in.
                    val label: String
                    val color: Int
                    when (state.feedMode) {
                        FeedMode.LIVE -> {
                            label = "● LINKED"
                            color = R.color.green_500
                        }
                        FeedMode.PROBING -> {
                            label = "● LINKING"
                            color = R.color.sky_400
                        }
                        FeedMode.MOCK -> {
                            label = "● SIMULATED"
                            color = R.color.amber_500
                        }
                    }
                    binding.headerConnection.text = label
                    binding.headerConnection.setTextColor(getColor(color))
                }
            }
        }
        binding.bottomNavigation.setOnItemSelectedListener { item ->
            when (item.itemId) {
                R.id.navigation_command -> showScreen(StarCommandFragment())
                R.id.navigation_protocols -> showScreen(ProtocolsFragment())
                R.id.navigation_simulation -> showScreen(SimulationFragment())
                R.id.navigation_expedition -> showScreen(ExpeditionFragment())
            }
            true
        }
    }

    override fun onStart() {
        super.onStart()
        viewModel.startPolling()
    }

    override fun onStop() {
        viewModel.stopPolling()
        super.onStop()
    }

    private fun showScreen(fragment: Fragment) {
        supportFragmentManager.beginTransaction()
            .replace(R.id.screen_container, fragment)
            .commit()
    }
}
