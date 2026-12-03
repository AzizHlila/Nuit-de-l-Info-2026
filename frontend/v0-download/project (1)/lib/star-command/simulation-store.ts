import { mockAlerts, mockMissionStatus, mockSubsystems, mockTimeline, mockVigilance } from './mock-data'
import { scenarioById } from './scenarios'
import type {
  ActivatableScenario,
  Ch2019Status,
  LogEvent,
  SimulationState,
  TelemetryMetric,
  TelemetryPoint,
} from './simulation-types'
import type { MissionAlert, MissionStatus, Subsystem, TimelineEvent, VigilanceSnapshot } from './types'

/**
 * In-memory stand-in for the FastAPI simulation engine. Every service function in
 * api.ts / simulation-api.ts reads from here while no backend is configured, so the
 * Star Command overview and the Simulation Lab always show the same simulated world.
 */

const STEP_MS = 10 * 60_000
const WINDOW = 36
const RAMP_POINTS = 6
const START = Date.parse('2026-03-12T08:40:00Z')
const TOTAL_SENSORS = 16

type Reading = Omit<TelemetryPoint, 'time'>

const targets: Record<ActivatableScenario, Reading> = {
  normal: { airTempC: 33, groundTempC: 51, humidityPct: 15, windKmh: 12, bodyTempC: 36.8, heatStressIdx: 32, activitySteps: 70, alertnessPct: 96 },
  'extreme-heat': { airTempC: 47, groundTempC: 70, humidityPct: 6, windKmh: 9, bodyTempC: 39.1, heatStressIdx: 94, activitySteps: 12, alertnessPct: 68 },
  storm: { airTempC: 35, groundTempC: 46, humidityPct: 19, windKmh: 78, bodyTempC: 37, heatStressIdx: 40, activitySteps: 30, alertnessPct: 88 },
  snake: { airTempC: 34, groundTempC: 52, humidityPct: 14, windKmh: 14, bodyTempC: 37, heatStressIdx: 38, activitySteps: 55, alertnessPct: 97 },
  'low-battery': { airTempC: 36, groundTempC: 55, humidityPct: 12, windKmh: 15, bodyTempC: 37.1, heatStressIdx: 45, activitySteps: 0, alertnessPct: 36 },
}

const decimals: Record<TelemetryMetric, number> = {
  airTempC: 1,
  groundTempC: 1,
  humidityPct: 1,
  windKmh: 1,
  bodyTempC: 2,
  heatStressIdx: 0,
  activitySteps: 0,
  alertnessPct: 0,
}

const metrics = Object.keys(decimals) as TelemetryMetric[]

function noise(i: number, seed: number) {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453
  return x - Math.floor(x) - 0.5
}

function round(value: number, metric: TelemetryMetric) {
  const f = 10 ** decimals[metric]
  return Math.round(Math.max(0, value) * f) / f
}

function baselineTelemetry(): TelemetryPoint[] {
  return Array.from({ length: WINDOW }, (_, i) => {
    const p = i / (WINDOW - 1)
    const heat = Math.sin((p * Math.PI) / 2)
    const morningRamp = p < 0.15 ? p / 0.15 : 1
    return {
      time: new Date(START + i * STEP_MS).toISOString(),
      airTempC: round(27 + 14 * heat + noise(i, 1) * 0.8, 'airTempC'),
      groundTempC: round(36 + 27 * heat + noise(i, 2) * 1.2, 'groundTempC'),
      humidityPct: round(Math.max(4, 22 - 13 * heat + noise(i, 3) * 1.5), 'humidityPct'),
      windKmh: round(9 + 13 * p + noise(i, 4) * 3, 'windKmh'),
      bodyTempC: round(36.7 + 0.5 * heat + noise(i, 5) * 0.1, 'bodyTempC'),
      heatStressIdx: round(28 + 44 * heat + noise(i, 6) * 3, 'heatStressIdx'),
      activitySteps: round(150 * (1 - p) * morningRamp + 20 + noise(i, 7) * 30, 'activitySteps'),
      alertnessPct: round(97 - 6 * heat + noise(i, 8) * 2, 'alertnessPct'),
    }
  })
}

const defaultCh2019: Ch2019Status = {
  mode: 'Perimeter patrol',
  detection: 'clear',
  distanceM: null,
  bearing: null,
  confidencePct: null,
  batteryPct: 64,
}

const seedEvents: LogEvent[] = [
  { id: 'EVT-0012', timestamp: '2026-03-12T14:30:00Z', type: 'sync', source: 'Sat uplink', description: '412 telemetry packets received.', severity: 'info', status: 'logged' },
  { id: 'EVT-0011', timestamp: '2026-03-12T14:21:00Z', type: 'environment', source: 'Weather station WS-1', description: 'Air temperature ≥ 40°C for 95 min. Ground surface 63°C.', severity: 'critical', status: 'open' },
  { id: 'EVT-0010', timestamp: '2026-03-12T14:05:00Z', type: 'physiological', source: 'Vigilance band VB-2', description: 'Explorer voice check-in confirmed.', severity: 'info', status: 'logged' },
  { id: 'EVT-0009', timestamp: '2026-03-12T14:02:00Z', type: 'environment', source: 'Meteo forecast feed', description: 'SW storm cell flagged, ETA within 3 hours.', severity: 'warning', status: 'open' },
  { id: 'EVT-0008', timestamp: '2026-03-12T13:48:00Z', type: 'security', source: 'CH2019 thermal camera', description: 'Reptile signature 14 m north of perimeter.', severity: 'warning', status: 'open' },
  { id: 'EVT-0007', timestamp: '2026-03-12T13:30:00Z', type: 'equipment', source: 'CH2019 power module', description: 'Robot battery at 18%. Dock threshold 15%.', severity: 'advisory', status: 'open' },
  { id: 'EVT-0006', timestamp: '2026-03-12T13:12:00Z', type: 'physiological', source: 'Vigilance band VB-2', description: 'Reduced movement for 27 min inside check-in window.', severity: 'warning', status: 'acknowledged' },
  { id: 'EVT-0005', timestamp: '2026-03-12T12:40:00Z', type: 'equipment', source: 'Solar array controller', description: 'Tracking angle adjusted to 62°.', severity: 'info', status: 'logged' },
  { id: 'EVT-0004', timestamp: '2026-03-12T11:54:00Z', type: 'equipment', source: 'Habitat water loop', description: 'Pressure drop in secondary filtration unit.', severity: 'advisory', status: 'resolved' },
]

interface Store {
  sim: SimulationState
  mission: MissionStatus
  vigilance: VigilanceSnapshot
  subsystems: Subsystem[]
  alerts: MissionAlert[]
  timeline: TimelineEvent[]
  telemetry: TelemetryPoint[]
  events: LogEvent[]
}

let alertSeq = 108
let eventSeq = 13
let timelineSeq = 13

function createStore(): Store {
  const telemetry = baselineTelemetry()
  return {
    sim: {
      scenario: 'baseline',
      activatedAt: null,
      clock: telemetry[telemetry.length - 1].time,
      link: 'online',
      activeSensors: 15,
      totalSensors: TOTAL_SENSORS,
      ch2019: { ...defaultCh2019, mode: 'Perimeter tracking', batteryPct: 18 },
    },
    mission: structuredClone(mockMissionStatus),
    vigilance: structuredClone(mockVigilance),
    subsystems: structuredClone(mockSubsystems),
    alerts: structuredClone(mockAlerts),
    timeline: structuredClone(mockTimeline),
    telemetry,
    events: structuredClone(seedEvents),
  }
}

export const store: Store = createStore()

const pad4 = (n: number) => String(n).padStart(4, '0')

function appendTelemetry(target: Reading, seed: number) {
  const last = store.telemetry[store.telemetry.length - 1]
  const lastTime = Date.parse(last.time)
  const added: TelemetryPoint[] = []
  for (let k = 1; k <= RAMP_POINTS; k++) {
    const f = 1 - (1 - k / RAMP_POINTS) ** 2
    const point = { time: new Date(lastTime + k * STEP_MS).toISOString() } as TelemetryPoint
    for (const m of metrics) {
      const jitter = k === RAMP_POINTS ? 0 : noise(k + seed * 7, metrics.indexOf(m)) * (decimals[m] === 2 ? 0.08 : 1.6)
      point[m] = round(last[m] + (target[m] - last[m]) * f + jitter, m)
    }
    added.push(point)
  }
  store.telemetry = [...store.telemetry, ...added].slice(-WINDOW)
  return added[added.length - 1]
}

function patchSubsystem(list: Subsystem[], id: string, patch: Partial<Subsystem>) {
  return list.map((s) => {
    if (s.id !== id) return s
    const trend = patch.levelPct != null ? [...s.trend.slice(1), patch.levelPct] : s.trend
    return { ...s, ...patch, trend }
  })
}

function normalBase(clock: string) {
  const mission: MissionStatus = {
    ...structuredClone(mockMissionStatus),
    state: 'in-camp',
    connection: 'online',
    readinessPct: 92,
    lastSync: clock,
  }
  const vigilance: VigilanceSnapshot = {
    ...structuredClone(mockVigilance),
    status: 'nominal',
    fatigueWarning: null,
    inactivityMinutes: 6,
    responsivenessPct: 97,
    activityLevel: 'moderate',
    lastCheckIn: clock,
  }
  let subsystems = structuredClone(mockSubsystems)
  subsystems = patchSubsystem(subsystems, 'energy', { status: 'nominal', levelPct: 84, primaryMetric: '2.10 kW solar input', secondaryMetric: '0.58 kW load' })
  subsystems = patchSubsystem(subsystems, 'water', { status: 'nominal', levelPct: 58, primaryMetric: '232 L remaining', secondaryMetric: '≈ 13 days at current use' })
  subsystems = patchSubsystem(subsystems, 'robot', { status: 'nominal', levelPct: 64, primaryMetric: 'Perimeter patrol · clear', secondaryMetric: 'Dock at < 15%' })
  return { mission, vigilance, subsystems }
}

function raiseAlert(alert: Omit<MissionAlert, 'id' | 'status' | 'timestamp'>) {
  store.alerts = [
    { ...alert, id: `ALR-${pad4(alertSeq++)}`, status: 'active', timestamp: store.sim.clock },
    ...store.alerts,
  ]
}

function logEvent(event: Omit<LogEvent, 'id' | 'timestamp'>) {
  store.events = [{ ...event, id: `EVT-${pad4(eventSeq++)}`, timestamp: store.sim.clock }, ...store.events]
}

function addTimeline(event: Omit<TimelineEvent, 'id' | 'timestamp'>) {
  store.timeline = [{ ...event, id: `T-${timelineSeq++}`, timestamp: store.sim.clock }, ...store.timeline]
}

export function applyScenario(id: ActivatableScenario) {
  const def = scenarioById[id]
  const point = appendTelemetry(targets[id], alertSeq)
  const clock = point.time
  store.sim = { ...store.sim, clock }

  const { mission, vigilance, subsystems: baseSubsystems } = normalBase(clock)
  let subsystems = baseSubsystems
  let ch2019: Ch2019Status = { ...defaultCh2019 }
  let link: SimulationState['link'] = 'online'
  let activeSensors = TOTAL_SENSORS
  let uv = 10
  const windDirection = 'SW'

  logEvent({
    type: 'scenario',
    source: 'Simulation Lab',
    description: `Scenario ${def.code} “${def.title}” activated.`,
    severity: 'info',
    status: 'logged',
  })

  switch (id) {
    case 'normal': {
      store.alerts = store.alerts.map((a) => (a.status === 'active' ? { ...a, status: 'acknowledged' } : a))
      store.events = store.events.map((e) => (e.status === 'open' ? { ...e, status: 'resolved' } : e))
      logEvent({ type: 'environment', source: 'Weather station WS-1', description: 'Conditions back within seasonal baseline. Open events resolved.', severity: 'info', status: 'resolved' })
      addTimeline({ kind: 'system', title: 'Normal conditions restored', detail: 'Simulation reset — all systems nominal' })
      break
    }
    case 'extreme-heat': {
      uv = 12
      mission.state = 'heatstroke-risk'
      mission.readinessPct = 48
      vigilance.status = 'alert'
      vigilance.responsivenessPct = 71
      vigilance.activityLevel = 'low'
      vigilance.inactivityMinutes = 18
      vigilance.fatigueWarning = 'Simulated heat-stress index above threshold — shade and hydration protocol'
      subsystems = patchSubsystem(subsystems, 'habitat', { status: 'caution', primaryMetric: '41°C interior', secondaryMetric: 'Shade cover at max' })
      subsystems = patchSubsystem(subsystems, 'water', { status: 'caution', levelPct: 52, primaryMetric: '208 L remaining', secondaryMetric: 'Consumption ×1.8' })
      raiseAlert({
        title: 'Heatstroke risk — extreme heat',
        description: `Ground surface ${point.groundTempC}°C, air ${point.airTempC}°C. Explorer heat-stress index at ${point.heatStressIdx}.`,
        severity: 'critical',
        origin: 'Weather station WS-1 + vigilance band',
        recommendedAction: 'Move explorer to shaded habitat. Hydrate 250 ml every 15 min. Switch to 15-min check-ins.',
        details: [
          { label: 'Ground temp', value: `${point.groundTempC}°C` },
          { label: 'Air temp', value: `${point.airTempC}°C` },
          { label: 'Heat-stress idx', value: String(point.heatStressIdx) },
        ],
      })
      logEvent({ type: 'environment', source: 'Weather station WS-1', description: `Ground surface reached ${point.groundTempC}°C, air ${point.airTempC}°C.`, severity: 'critical', status: 'open' })
      logEvent({ type: 'physiological', source: 'Vigilance band VB-2', description: `Body temperature ${point.bodyTempC}°C, heat-stress index ${point.heatStressIdx} (simulated).`, severity: 'critical', status: 'open' })
      addTimeline({ kind: 'sensor', title: 'Heatstroke risk raised', detail: `Ground ${point.groundTempC}°C · air ${point.airTempC}°C` })
      break
    }
    case 'storm': {
      uv = 6
      link = 'degraded'
      activeSensors = 13
      mission.state = 'emergency-return'
      mission.connection = 'degraded'
      mission.readinessPct = 55
      subsystems = patchSubsystem(subsystems, 'comms', { status: 'caution', levelPct: 58, primaryMetric: 'Sat uplink · 1.2 Mbps', secondaryMetric: 'Dust attenuation' })
      subsystems = patchSubsystem(subsystems, 'energy', { status: 'caution', levelPct: 80, primaryMetric: 'Turbines parked', secondaryMetric: 'Array in stow position' })
      ch2019 = { ...ch2019, mode: 'Sheltered — docked', batteryPct: 66 }
      raiseAlert({
        title: 'Storm warning — gale-force gusts',
        description: `Wind speed ${point.windKmh} km/h from the south-west and rising. Sand storm front at camp perimeter.`,
        severity: 'warning',
        origin: 'Anemometer AN-1 + meteo feed',
        recommendedAction: 'Return explorer to habitat. Stow solar array, park turbines, close vents, secure rover leeward.',
        details: [
          { label: 'Wind', value: `${point.windKmh} km/h SW` },
          { label: 'Visibility', value: '< 200 m' },
          { label: 'Sensors online', value: `${activeSensors}/${TOTAL_SENSORS}` },
        ],
      })
      logEvent({ type: 'environment', source: 'Anemometer AN-1', description: `Wind speed rising to ${point.windKmh} km/h. Storm front imminent.`, severity: 'warning', status: 'open' })
      logEvent({ type: 'equipment', source: 'Comms relay', description: 'Uplink degraded by dust attenuation. 3 sensors offline.', severity: 'advisory', status: 'open' })
      addTimeline({ kind: 'sensor', title: 'Storm warning issued', detail: `Gusts ${point.windKmh} km/h · emergency return` })
      break
    }
    case 'snake': {
      mission.readinessPct = 78
      ch2019 = { ...ch2019, mode: 'Target tracking', detection: 'reptile', distanceM: 6, bearing: 'N', confidencePct: 94 }
      subsystems = patchSubsystem(subsystems, 'robot', { status: 'caution', primaryMetric: 'Reptile detected · 6 m N', secondaryMetric: 'Thermal track · 94% confidence' })
      raiseAlert({
        title: 'Perimeter breach — snake detected',
        description: 'CH2019 thermal camera tracking a reptile signature 6 m north, inside the habitat perimeter.',
        severity: 'warning',
        origin: 'CH2019 assistant robot',
        recommendedAction: 'Explorer to remain inside habitat. Keep boots on. CH2019 to hold visual until the reptile exits the perimeter.',
        details: [
          { label: 'Distance', value: '6 m N' },
          { label: 'Confidence', value: '94%' },
          { label: 'Robot mode', value: 'Tracking' },
        ],
      })
      logEvent({ type: 'security', source: 'CH2019 thermal camera', description: 'Reptile signature inside perimeter, 6 m north. Tracking engaged.', severity: 'warning', status: 'open' })
      addTimeline({ kind: 'system', title: 'CH2019 security alert', detail: 'Snake detected 6 m north of habitat' })
      break
    }
    case 'low-battery': {
      mission.readinessPct = 41
      vigilance.status = 'alert'
      vigilance.inactivityMinutes = 96
      vigilance.responsivenessPct = 38
      vigilance.activityLevel = 'low'
      vigilance.fatigueWarning = 'No movement recorded for 96 min during the check-in window'
      ch2019 = { ...ch2019, mode: 'Docking — failed', detection: 'offline', batteryPct: 7 }
      subsystems = patchSubsystem(subsystems, 'energy', { status: 'fault', levelPct: 14, primaryMetric: '0.12 kW solar input', secondaryMetric: 'Load shedding active' })
      subsystems = patchSubsystem(subsystems, 'robot', { status: 'fault', levelPct: 7, primaryMetric: 'Docking failed', secondaryMetric: 'Camera offline' })
      raiseAlert({
        title: 'Low battery — energy bank 14%',
        description: 'Energy bank below reserve threshold. CH2019 at 7% and unable to dock.',
        severity: 'warning',
        origin: 'Power management unit',
        recommendedAction: 'Shed non-critical loads. Prioritise comms and vigilance band. Manually dock CH2019.',
        details: [
          { label: 'Energy bank', value: '14%' },
          { label: 'CH2019', value: '7%' },
          { label: 'Solar input', value: '0.12 kW' },
        ],
      })
      raiseAlert({
        title: 'Explorer inactivity — 96 min',
        description: 'No significant movement and two missed check-in prompts from the vigilance band.',
        severity: 'critical',
        origin: 'Wearable vigilance band',
        recommendedAction: 'Trigger audible prompt. If no response within 10 min, escalate to rescue coordinator.',
        details: [
          { label: 'Inactivity', value: '96 min' },
          { label: 'Missed check-ins', value: '2' },
          { label: 'Responsiveness', value: '38%' },
        ],
      })
      logEvent({ type: 'equipment', source: 'Power management unit', description: 'Energy bank 14%, CH2019 battery 7%. Load shedding engaged.', severity: 'warning', status: 'open' })
      logEvent({ type: 'physiological', source: 'Vigilance band VB-2', description: 'No movement for 96 min, 2 missed check-ins (simulated).', severity: 'critical', status: 'open' })
      addTimeline({ kind: 'check-in', title: 'Missed check-in', detail: 'No response for 96 min · low battery' })
      break
    }
  }

  mission.environment = {
    airTempC: Math.round(point.airTempC),
    groundTempC: Math.round(point.groundTempC),
    humidityPct: Math.round(point.humidityPct),
    windKmh: Math.round(point.windKmh),
    windDirection,
    uvIndex: uv,
  }

  store.mission = mission
  store.vigilance = vigilance
  store.subsystems = subsystems
  store.sim = { ...store.sim, scenario: id, activatedAt: clock, link, activeSensors, ch2019 }
}

export function clearEvents() {
  store.events = []
}
