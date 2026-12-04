package com.namib.explorer

import android.app.Application
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import com.namib.explorer.data.MissionRepository
import org.osmdroid.config.Configuration

class NamibApplication : Application() {
    val missionRepository = MissionRepository()

    val mainViewModelFactory = object : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return MainViewModel(missionRepository) as T
        }
    }

    override fun onCreate() {
        super.onCreate()

        // osmdroid has to be configured *before* the first MapView is constructed,
        // because the MapView captures this configuration (including the HTTP user
        // agent) at creation time. Doing it in the fragment was too late: tiles went
        // out with the default "osmdroid" agent, which the OpenStreetMap tile policy
        // refuses, so the map rendered blank.
        val preferences = getSharedPreferences("osmdroid", MODE_PRIVATE)
        Configuration.getInstance().apply {
            load(this@NamibApplication, preferences)
            // OSM asks apps to identify themselves. A package-derived agent is what
            // their policy expects; without it requests are blocked.
            userAgentValue = "${BuildConfig.APPLICATION_ID}-field-copilot"
        }
    }
}
