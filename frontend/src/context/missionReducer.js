import { SCENARIO_BY_ID } from '../data/scenarios.js'
import { BASELINE_SUBSYSTEMS, BASELINE_TARGETS, HISTORY_LIMIT, MOVEMENT_THRESHOLD } from '../data/mission.js'
import { createAlert, createEvent, createInitialState } from '../data/seeds.js'
import { MINUTE_MS } from '../utils/format.js'
import { MISSION_STATE_META } from '../utils/status.js'
import { CONNECTION_STATUS, resolveConnection } from '../utils/connection.js'

export const ACTIONS = {
  TELEMETRY_FRAME: 'telemetry/frame',
  SCENARIO_TRIGGERED: 'scenario/triggered',
  ALERT_ACKNOWLEDGED: 'alert/acknowledged',
  TASK_TOGGLED: 'task/toggled',
  GEAR_PACKED_CHANGED: 'gear/packedChanged',
  GEAR_DURATION_CHANGED: 'gear/durationChanged',
  MISSION_STATE_CHANGED: 'mission/stateChanged',
  NETWORK_STATUS_CHANGED: 'network/statusChanged',
  CONNECTION_MODE_CHANGED: 'connection/modeChanged',
  SIMULATION_RESET: 'simulation/reset',

  // Hydration: replace a slice with what the API actually holds instead of
  // replaying a scenario locally. These log no event of their own.
  ALERTS_HYDRATED: 'hydrate/alerts',
  CHECKLISTS_HYDRATED: 'hydrate/checklists',
  MISSION_HYDRATED: 'hydrate/mission',
  SCENARIO_HYDRATED: 'hydrate/scenario',
  MAP_HYDRATED: 'hydrate/map',
  SUBSYSTEMS_HYDRATED: 'hydrate/subsystems',
  HISTORY_HYDRATED: 'hydrate/history',
}

export function missionReducer(state, action) {
  switch (action.type) {
    case ACTIONS.TELEMETRY_FRAME:
      return applyTelemetryFrame(state, action.frame)
    case ACTIONS.SCENARIO_TRIGGERED:
      return applyScenario(state, action)
    case ACTIONS.ALERT_ACKNOWLEDGED:
      return acknowledgeAlert(state, action)
    case ACTIONS.ALERTS_HYDRATED:
      return { ...state, alerts: action.alerts }
    case ACTIONS.CHECKLISTS_HYDRATED:
      return {
        ...state,
        // Merge instead of replace: the protocol page owns ids the API does not
        // know about (gear, maintenance), and those must keep their local value.
        taskStatus: { ...state.taskStatus, ...action.taskStatus },
        checklistByItem: action.byItem,
      }
    case ACTIONS.MISSION_HYDRATED:
      // The day number only. `progress` is the route completion percentage and
      // stays on `explorerRoute`, so the two can never be confused again.
      return { ...state, missionDay: action.missionDay }
    case ACTIONS.SCENARIO_HYDRATED:
      return { ...state, activeScenario: action.activeScenario }
    case ACTIONS.MAP_HYDRATED:
      return applyMap(state, action.map)
    case ACTIONS.SUBSYSTEMS_HYDRATED:
      return { ...state, subsystems: action.subsystems }
    case ACTIONS.HISTORY_HYDRATED:
      // Seed once with the engine's own window, then let the telemetry frames
      // append to it. Replacing on every tick would fight the live feed.
      return { ...state, history: action.rows.slice(-HISTORY_LIMIT) }
    case ACTIONS.TASK_TOGGLED:
      return {
        ...state,
        taskStatus: { ...state.taskStatus, [action.taskId]: !state.taskStatus[action.taskId] },
      }
    case ACTIONS.GEAR_PACKED_CHANGED:
      return {
        ...state,
        gear: { ...state.gear, packed: { ...state.gear.packed, [action.itemId]: action.packed } },
      }
    case ACTIONS.GEAR_DURATION_CHANGED:
      return { ...state, gear: { ...state.gear, duration: action.duration } }
    case ACTIONS.MISSION_STATE_CHANGED:
      return changeMissionState(state, action)
    case ACTIONS.NETWORK_STATUS_CHANGED:
      return changeConnection(state, { networkOnline: action.networkOnline }, action)
    case ACTIONS.CONNECTION_MODE_CHANGED:
      return changeConnection(state, { connectionMode: action.mode }, action)
    case ACTIONS.SIMULATION_RESET:
      return resetSimulation(state, action)
    default:
      return state
  }
}

// GET /map is the single source for the map page: viewport, pins, planned route
// and the explorer fix. It replaces the whole map slice rather than merging, so
// a pin that disappears server-side (resolved alert, moved robot) actually goes.
function applyMap(state, map) {
  return {
    ...state,
    map: {
      center: map.center,
      bounds: map.bounds,
      counts: map.counts,
      generatedAt: map.generatedAt,
    },
    mapFeatures: map.features,
    mapZones: map.zones,
    mapTracks: map.tracks,
    mapContacts: map.contacts,
    mapRobots: map.robots,
    mapCamp: map.camp,
    mapRings: map.rings,
    mapStorm: map.storm,
    mapRobotTrails: map.robotTrails,
    mapRadioContacts: map.radioContacts,
    explorerRoute: map.route,
    explorerPosition: map.explorer,
  }
}

function applyTelemetryFrame(state, frame) {
  const { receivedAt, groundTemp, airTemp, humidity, windSpeed, visibilityKm, heartRate, bodyTemp, movement } = frame
  const movementIsActive = state.targets.movement >= MOVEMENT_THRESHOLD && movement >= MOVEMENT_THRESHOLD
  // `condition` is derived by the adapter from the API's own condition string.
  // Omitting it pinned the weather card to the baseline "Clear" even during a
  // backend sandstorm.
  const condition = frame.condition ?? state.environment.condition

  return {
    ...state,
    lastSync: receivedAt,
    environment: { ...state.environment, groundTemp, airTemp, humidity, windSpeed, visibilityKm, condition },
    vitals: { heartRate, bodyTemp, movement },
    explorer: movementIsActive ? { ...state.explorer, lastMovementAt: receivedAt } : state.explorer,
    history: [...state.history, { time: receivedAt, groundTemp, airTemp, humidity, windSpeed, heartRate, bodyTemp }].slice(
      -HISTORY_LIMIT,
    ),
  }
}

function applyScenario(state, { scenarioId, now, id, live = false }) {
  const scenario = SCENARIO_BY_ID[scenarioId]
  if (!scenario) return state

  // In live mode the engine owns the state: it will move the sensors, raise its
  // own alert and report it back through the polls. Applying the scenario locally
  // as well is what produced two copies of every alert (one with a local id, one
  // from the backend). Keep only the parts the engine cannot know about here —
  // which button is active, and the operator's event entry.
  if (live) {
    return {
      ...state,
      activeScenario: scenario.id,
      missionState: scenario.reset
        ? 'IN_CAMP'
        : scenario.escalateRaidTo && state.missionState === 'ON_RAID'
          ? scenario.escalateRaidTo
          : state.missionState,
      events: [
        createEvent({
          id: `evt-${id}`,
          timestamp: now,
          type: 'SCENARIO',
          source: 'Simulation Lab',
          severity: scenario.tone,
          description: `${scenario.eventText} Engine switched to "${scenario.id}".`,
          status: 'open',
        }),
        ...state.events,
      ],
    }
  }

  if (scenario.reset) {
    return {
      ...state,
      activeScenario: scenario.id,
      missionState: 'IN_CAMP',
      targets: { ...BASELINE_TARGETS },
      environment: { ...state.environment, condition: BASELINE_TARGETS.condition },
      subsystems: { ...BASELINE_SUBSYSTEMS },
      detection: null,
      explorer: { ...state.explorer, lastMovementAt: now },
      alerts: state.alerts.map((alert) => (alert.status === 'resolved' ? alert : { ...alert, status: 'resolved' })),
      events: [
        createEvent({
          id: `evt-${id}`,
          timestamp: now,
          type: 'SCENARIO',
          source: 'Simulation Lab',
          severity: scenario.tone,
          description: scenario.eventText,
          status: 'closed',
        }),
        ...state.events,
      ],
    }
  }

  const escalated = Boolean(scenario.alert && scenario.alert.escalation !== 'none')
  const inactivityStart = scenario.inactiveForMinutes
    ? new Date(new Date(now).getTime() - scenario.inactiveForMinutes * MINUTE_MS).toISOString()
    : null

  return {
    ...state,
    activeScenario: scenario.id,
    targets: { ...state.targets, ...scenario.targets },
    environment: scenario.targets?.condition
      ? { ...state.environment, condition: scenario.targets.condition }
      : state.environment,
    subsystems: mergeSubsystems(state.subsystems, scenario.subsystems),
    detection: scenario.detection ?? state.detection,
    missionState: scenario.escalateRaidTo && state.missionState === 'ON_RAID' ? scenario.escalateRaidTo : state.missionState,
    explorer: inactivityStart ? { ...state.explorer, lastMovementAt: inactivityStart } : state.explorer,
    alerts: scenario.alert
      ? [createAlert({ id: `alert-${id}`, timestamp: now, ...scenario.alert }), ...state.alerts]
      : state.alerts,
    events: [
      createEvent({
        id: `evt-${id}`,
        timestamp: now,
        type: 'SCENARIO',
        source: 'Simulation Lab',
        severity: scenario.tone,
        description: scenario.eventText,
        status: escalated ? 'escalated' : 'open',
      }),
      ...state.events,
    ],
  }
}

function mergeSubsystems(current, patch = {}) {
  return Object.fromEntries(
    Object.entries(current).map(([key, subsystem]) => [key, patch[key] ? { ...subsystem, ...patch[key] } : subsystem]),
  )
}

function acknowledgeAlert(state, { alertId, now, id }) {
  const target = state.alerts.find((alert) => alert.id === alertId)
  if (!target || target.status !== 'active') return state

  const escalation = target.escalation === 'hq-notified' ? 'hq-acknowledged' : target.escalation

  return {
    ...state,
    alerts: state.alerts.map((alert) =>
      alert.id === alertId ? { ...alert, status: 'acknowledged', escalation } : alert,
    ),
    events: [
      createEvent({
        id: `evt-${id}`,
        timestamp: now,
        type: 'OPERATOR',
        source: 'Star Command HQ',
        severity: target.severity,
        description: `Acknowledged: ${target.title}`,
        status: 'closed',
      }),
      ...state.events,
    ],
  }
}

function changeMissionState(state, { missionState, now, id }) {
  if (state.missionState === missionState) return state
  return {
    ...state,
    missionState,
    events: [
      createEvent({
        id: `evt-${id}`,
        timestamp: now,
        type: 'OPERATOR',
        source: 'Star Command HQ',
        severity: MISSION_STATE_META[missionState].status,
        description: `Mission state set to ${MISSION_STATE_META[missionState].label}.`,
        status: 'logged',
      }),
      ...state.events,
    ],
  }
}

const CONNECTION_EVENT = {
  [CONNECTION_STATUS.ONLINE]: {
    severity: 'nominal',
    status: 'closed',
    description: 'Telemetry link restored. Live feed resumed.',
  },
  [CONNECTION_STATUS.SIMULATED_OFFLINE]: {
    severity: 'warning',
    status: 'logged',
    description: 'Simulated offline mode engaged. Live feed paused; showing last known values.',
  },
  [CONNECTION_STATUS.LOST]: {
    severity: 'critical',
    status: 'open',
    description: 'Browser connection lost. Live feed paused; showing last known values.',
  },
}

function changeConnection(state, patch, { now, id }) {
  if (Object.keys(patch).every((key) => state[key] === patch[key])) return state

  const previous = resolveConnection(state)
  const next = { ...state, ...patch }
  const current = resolveConnection(next)
  const updated = { ...next, connection: current === CONNECTION_STATUS.ONLINE ? 'online' : 'offline' }
  if (current === previous) return updated

  return {
    ...updated,
    events: [
      createEvent({
        id: `evt-${id}`,
        timestamp: now,
        type: 'SYSTEM',
        source: 'Telemetry link',
        ...CONNECTION_EVENT[current],
      }),
      ...state.events,
    ],
  }
}

function resetSimulation(state, { now, id }) {
  const fresh = createInitialState(new Date(now))
  return {
    ...fresh,
    connection: state.connection,
    connectionMode: state.connectionMode,
    networkOnline: state.networkOnline,
    taskStatus: state.taskStatus,
    gear: state.gear,
    events: [
      createEvent({
        id: `evt-${id}`,
        timestamp: now,
        type: 'SYSTEM',
        source: 'Simulation Lab',
        severity: 'nominal',
        description: 'Simulation reset. Environment, subsystems and alerts restored to baseline.',
        status: 'closed',
      }),
      ...state.events,
    ],
  }
}
