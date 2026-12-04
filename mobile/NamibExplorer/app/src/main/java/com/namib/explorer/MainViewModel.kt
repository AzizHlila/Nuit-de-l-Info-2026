package com.namib.explorer

import androidx.lifecycle.ViewModel
import com.namib.explorer.data.MissionRepository
import com.namib.explorer.data.SimulationEvent
import com.namib.explorer.data.models.ChecklistItem

class MainViewModel(private val repository: MissionRepository) : ViewModel() {
    val missionState = repository.state

    fun simulate(event: SimulationEvent) = repository.simulate(event)
    fun toggleChecklist(item: ChecklistItem) = repository.toggleChecklist(item)
    fun acknowledgeAlert(id: Long) = repository.acknowledgeAlert(id)
    fun toggleMapLayer(layer: String) = repository.toggleMapLayer(layer)
    fun checkIn() = repository.checkIn()
    fun roverCommand(command: String) = repository.setRoverCommand(command)
}
