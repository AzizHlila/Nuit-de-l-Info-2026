import { isBackendConfigured, request, simulated } from './api'
import { applyScenario, clearEvents, store } from './simulation-store'
import type { ActivatableScenario, LogEvent, SimulationState, TelemetryPoint } from './simulation-types'
import type { SourcedResponse } from './types'

const simulatedLatency = () => new Promise((r) => setTimeout(r, 450))

export async function getSimulationState(): Promise<SourcedResponse<SimulationState>> {
  if (!isBackendConfigured) return simulated(store.sim)
  return request<SimulationState>('/api/v1/simulation/state')
}

export async function getTelemetry(): Promise<SourcedResponse<TelemetryPoint[]>> {
  if (!isBackendConfigured) return simulated(store.telemetry)
  return request<TelemetryPoint[]>('/api/v1/telemetry/history?window=6h')
}

export async function getEventLog(): Promise<SourcedResponse<LogEvent[]>> {
  if (!isBackendConfigured) return simulated(store.events)
  return request<LogEvent[]>('/api/v1/events')
}

/** Simulated demonstration only — never sends commands to field hardware. */
export async function activateScenario(id: ActivatableScenario): Promise<SourcedResponse<SimulationState>> {
  if (!isBackendConfigured) {
    await simulatedLatency()
    applyScenario(id)
    return simulated(store.sim)
  }
  return request<SimulationState>(`/api/v1/simulation/scenarios/${id}/activate`, { method: 'POST' })
}

export async function resetSimulation(): Promise<SourcedResponse<SimulationState>> {
  if (!isBackendConfigured) {
    await simulatedLatency()
    applyScenario('normal')
    return simulated(store.sim)
  }
  return request<SimulationState>('/api/v1/simulation/reset', { method: 'POST' })
}

export async function clearEventLog(): Promise<SourcedResponse<LogEvent[]>> {
  if (!isBackendConfigured) {
    clearEvents()
    return simulated(store.events)
  }
  return request<LogEvent[]>('/api/v1/events', { method: 'DELETE' })
}
