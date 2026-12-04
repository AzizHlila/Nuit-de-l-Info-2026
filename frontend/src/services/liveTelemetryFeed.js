// Live telemetry feed: the REST counterpart of `createSimulatedTelemetryFeed`.
//
// It exposes the exact same interface (subscribe / setTargets / start / stop) so
// MissionContext can swap one for the other without the pages or the reducer
// knowing. Instead of stepping values locally it polls the backend and emits the
// frames the adapters produce.
//
// Cadence follows the simulator: the engine ticks every 5 s, so polling faster
// than that only repeats the same snapshot. GPS is written every 10 s.
//
// Failures are not swallowed: the listener receives them through `onError` so the
// UI can fall back to "simulated offline" instead of freezing silently.

import { api, ApiError } from './apiClient.js'
import { toTelemetryFrame } from './adapters.js'

export const TELEMETRY_POLL_MS = 5000

// GET /map is one call for the whole map page, so it can follow the engine tick.
export const MAP_POLL_MS = 5000

// Camp energy/water/infrastructure drift far slower than the sensors.
export const SUBSYSTEMS_POLL_MS = 15000

// Vigilance only changes on a check-in or on a slow drift, so it is the laziest tier.
export const VIGILANCE_POLL_MS = 30000

export function createLiveTelemetryFeed({ intervalMs = TELEMETRY_POLL_MS, onError } = {}) {
  const listeners = new Set()
  let timerId = null
  let inFlight = false
  let stopped = true
  // Targets are a simulation-only concept; kept so the interface is complete.
  let targets = {}

  async function publish() {
    // A slow backend must not stack requests on top of each other.
    if (inFlight || stopped) return
    inFlight = true
    try {
      const [environment, health, vigilance] = await Promise.all([
        api.environment.current(),
        api.health.current(),
        api.health.vigilance().catch(() => null),
      ])
      const movement =
        vigilance?.activity_level === 'walking' ? 34 : vigilance?.activity_level === 'resting' ? 8 : undefined
      const frame = toTelemetryFrame(environment, health, { receivedAt: health?.timestamp ?? environment?.timestamp })
      if (movement !== undefined) frame.movement = movement
      listeners.forEach((listener) => listener(frame))
    } catch (error) {
      if (error?.name === 'AbortError') return
      const apiError = error instanceof ApiError ? error : new ApiError(String(error?.message ?? error))
      onError?.(apiError)
    } finally {
      inFlight = false
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setTargets(nextTargets) {
      targets = { ...nextTargets }
    },
    start() {
      if (timerId !== null) return
      stopped = false
      timerId = setInterval(publish, intervalMs)
      // Emit one frame immediately so the first paint is not a blank card.
      publish()
    },
    stop() {
      if (timerId === null) return
      clearInterval(timerId)
      timerId = null
      stopped = true
    },
    get running() {
      return !stopped
    },
  }
}

// One-shot probe used at boot to decide between live and simulated mode.
export async function probeBackend() {
  try {
    const health = await api.system.health()
    return { reachable: true, health }
  } catch (error) {
    return { reachable: false, error }
  }
}
