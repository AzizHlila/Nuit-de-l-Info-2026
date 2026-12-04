package com.namib.explorer

import android.os.Bundle
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.fragment.app.Fragment
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.namib.explorer.databinding.ActivityMainBinding
import kotlinx.coroutines.launch
import com.namib.explorer.ui.expedition.ExpeditionFragment
import com.namib.explorer.ui.protocols.ProtocolsFragment
import com.namib.explorer.ui.simulation.SimulationFragment
import com.namib.explorer.ui.starcommand.StarCommandFragment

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
                    binding.headerConnection.text = if (state.isOnline) "● LINKED" else "● OFFLINE"
                    binding.headerConnection.setTextColor(getColor(if (state.isOnline) R.color.green_500 else R.color.amber_500))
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

    private fun showScreen(fragment: Fragment) {
        supportFragmentManager.beginTransaction()
            .replace(R.id.screen_container, fragment)
            .commit()
    }
}
