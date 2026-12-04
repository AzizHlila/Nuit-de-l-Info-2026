// Emits telemetry frames with the same shape a WebSocket or REST feed would provide,
// so a live backend can replace this module without touching the pages or reducer.
const NOISE = {
  groundTemp: 0.6,
  airTemp: 0.25,
  humidity: 0.6,
  windSpeed: 1.1,
  visibilityKm: 0.15,
  heartRate: 1.5,
  bodyTemp: 0.04,
  movement: 3,
}

const LIMITS = {
  groundTemp: [-5, 90],
  airTemp: [-5, 55],
  humidity: [0, 100],
  windSpeed: [0, 120],
  visibilityKm: [0, 30],
  heartRate: [30, 200],
  bodyTemp: [34, 42],
  movement: [0, 100],
}

const DECIMALS = { visibilityKm: 1, bodyTemp: 1 }
const SMOOTHING = 0.35

function clampReading(key, value) {
  const [min, max] = LIMITS[key]
  return Math.min(max, Math.max(min, value))
}

function stepReading(key, current, target) {
  const drift = (target - current) * SMOOTHING
  const jitter = (Math.random() * 2 - 1) * NOISE[key]
  return clampReading(key, current + drift + jitter)
}

function roundReading(key, value) {
  const digits = DECIMALS[key] ?? 0
  return Number(value.toFixed(digits))
}

export function createSimulatedTelemetryFeed({ initialReadings, initialTargets, intervalMs = 3000 }) {
  const listeners = new Set()
  let readings = { ...initialReadings }
  let targets = { ...initialTargets }
  let timerId = null

  function publish() {
    const next = {}
    for (const key of Object.keys(NOISE)) {
      next[key] = stepReading(key, readings[key], targets[key])
    }
    readings = next

    const frame = { receivedAt: new Date().toISOString() }
    for (const key of Object.keys(NOISE)) {
      frame[key] = roundReading(key, readings[key])
    }
    listeners.forEach((listener) => listener(frame))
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
      timerId = setInterval(publish, intervalMs)
    },
    stop() {
      if (timerId === null) return
      clearInterval(timerId)
      timerId = null
    },
  }
}
