import {
  BASELINE_READINGS,
  BASELINE_SUBSYSTEMS,
  BASELINE_TARGETS,
  HISTORY_LIMIT,
  INITIAL_COMPLETED_TASK_IDS,
  INITIAL_SUBSYSTEM_OVERRIDES,
  MISSION,
} from './mission.js'
import { INITIAL_GEAR_PACKED, INITIAL_GEAR_DURATION } from './gear.js'
import { MINUTE_MS } from '../utils/format.js'
import { CONNECTION_MODE } from '../utils/connection.js'

export function createEvent({ id, timestamp, type, source, severity, description, status }) {
  return { id, timestamp, type, source, severity, description, status }
}

export function createAlert({ id, timestamp, severity, source, title, description, escalation, status = 'active' }) {
  return { id, timestamp, severity, source, title, description, escalation, status }
}

function createSeedHistory(now) {
  return Array.from({ length: 24 }, (_, index) => {
    const wave = Math.sin(index / 3.2)
    const drift = Math.cos(index / 2)
    return {
      time: new Date(now.getTime() - (23 - index) * 5 * MINUTE_MS).toISOString(),
      groundTemp: Number((BASELINE_READINGS.groundTemp + wave * 2).toFixed(1)),
      airTemp: Number((BASELINE_READINGS.airTemp + wave * 1.2).toFixed(1)),
      humidity: Number((BASELINE_READINGS.humidity + wave * 1.5).toFixed(1)),
      windSpeed: Number((BASELINE_READINGS.windSpeed + drift * 2.5).toFixed(1)),
      heartRate: Math.round(BASELINE_READINGS.heartRate + wave * 3),
      bodyTemp: Number((BASELINE_READINGS.bodyTemp + wave * 0.12).toFixed(2)),
    }
  }).slice(-HISTORY_LIMIT)
}

function withOverrides(subsystems, overrides) {
  return Object.fromEntries(
    Object.entries(subsystems).map(([key, subsystem]) => [key, { ...subsystem, ...overrides[key] }]),
  )
}

export function createInitialState(now = new Date()) {
  const minutesAgo = (minutes) => new Date(now.getTime() - minutes * MINUTE_MS).toISOString()

  return {
    missionDay: MISSION.startingDay,
    missionState: 'IN_CAMP',
    connection: 'online',
    connectionMode: CONNECTION_MODE.AUTO,
    networkOnline: true,
    lastSync: now.toISOString(),
    targets: { ...BASELINE_TARGETS },
    environment: {
      groundTemp: BASELINE_READINGS.groundTemp,
      airTemp: BASELINE_READINGS.airTemp,
      humidity: BASELINE_READINGS.humidity,
      windSpeed: BASELINE_READINGS.windSpeed,
      visibilityKm: BASELINE_READINGS.visibilityKm,
      condition: BASELINE_TARGETS.condition,
    },
    vitals: {
      heartRate: BASELINE_READINGS.heartRate,
      bodyTemp: BASELINE_READINGS.bodyTemp,
      movement: BASELINE_READINGS.movement,
    },
    explorer: {
      lastMovementAt: minutesAgo(2),
    },
    // Map slice. Empty until GET /map hydrates it; the local simulation builds
    // the same shapes in utils/mapFeatures.js when the backend is unreachable.
    map: null,
    mapFeatures: null,
    mapZones: null,
    mapTracks: null,
    mapContacts: null,
    mapRobots: null,
    mapCamp: null,
    mapRings: null,
    mapStorm: null,
    mapRobotTrails: null,
    mapRadioContacts: null,
    explorerRoute: null,
    explorerPosition: null,
    subsystems: withOverrides(BASELINE_SUBSYSTEMS, INITIAL_SUBSYSTEM_OVERRIDES),
    detection: null,
    alerts: [
      createAlert({
        id: 'seed-storm',
        timestamp: minutesAgo(14),
        severity: 'warning',
        source: 'Weather station',
        title: 'Storm front forecast',
        description: 'Sandstorm front expected in about six hours. Secure the rover and antenna before dusk.',
        escalation: 'hq-notified',
      }),
      createAlert({
        id: 'seed-heat',
        timestamp: minutesAgo(31),
        severity: 'warning',
        source: 'Environmental sensors',
        title: 'Extreme heat forecast',
        description: 'Ground temperature forecast to reach 62°C by 13:00. Limit raids to the early morning.',
        escalation: 'none',
      }),
      createAlert({
        id: 'seed-battery',
        timestamp: minutesAgo(9),
        severity: 'warning',
        source: 'CH2019 battery management',
        title: 'Low battery',
        description: 'CH2019 battery at 22%. Charging dock engaged and patrol paused.',
        escalation: 'none',
      }),
      createAlert({
        id: 'seed-inactivity',
        timestamp: minutesAgo(58),
        severity: 'info',
        source: 'Wearable motion sensor',
        title: 'Explorer inactivity — cleared',
        description: 'Stationary for 12 min during midday rest. Movement resumed and check-in confirmed.',
        escalation: 'none',
        status: 'acknowledged',
      }),
      createAlert({
        id: 'seed-snake',
        timestamp: minutesAgo(180),
        severity: 'info',
        source: 'CH2019 perimeter',
        title: 'CH2019 snake detection — sweep logged',
        description: 'Thermal contact at sector SW-2 cleared on patrol. Logged for review.',
        escalation: 'none',
        status: 'acknowledged',
      }),
    ],
    events: [
      createEvent({
        id: 'seed-event-1',
        timestamp: minutesAgo(180),
        type: 'SYSTEM',
        source: 'Camp Alpha',
        severity: 'nominal',
        description: 'Morning systems check completed. All subsystems reported.',
        status: 'closed',
      }),
      createEvent({
        id: 'seed-event-2',
        timestamp: minutesAgo(31),
        type: 'ALERT',
        source: 'Weather station',
        severity: 'warning',
        description: 'Storm front forecast received. Six-hour window.',
        status: 'open',
      }),
      createEvent({
        id: 'seed-event-3',
        timestamp: minutesAgo(9),
        type: 'ALERT',
        source: 'CH2019 battery management',
        severity: 'warning',
        description: 'CH2019 battery at 22%. Charging at dock.',
        status: 'open',
      }),
    ],
    history: createSeedHistory(now),
    activeScenario: null,
    taskStatus: Object.fromEntries(INITIAL_COMPLETED_TASK_IDS.map((id) => [id, true])),
    // taskId -> API checklist id, filled from GET /checklists in live mode so the
    // checklist PATCH knows which list an item belongs to. Empty when local.
    checklistByItem: {},
    gear: {
      duration: INITIAL_GEAR_DURATION,
      packed: { ...INITIAL_GEAR_PACKED },
    },
  }
}
