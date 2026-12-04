package com.namib.explorer

import android.app.Application
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import com.namib.explorer.data.MissionRepository

class NamibApplication : Application() {
    val missionRepository = MissionRepository()

    val mainViewModelFactory = object : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return MainViewModel(missionRepository) as T
        }
    }
}
