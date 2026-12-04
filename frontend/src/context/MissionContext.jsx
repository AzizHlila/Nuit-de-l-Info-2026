import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { ACTIONS, missionReducer } from './missionReducer.js'
import { createInitialState } from '../data/seeds.js'
import { BASELINE_READINGS, BASELINE_TARGETS, MISSION } from '../data/mission.js'
import { createSimulatedTelemetryFeed } from '../services/telemetryService.js'
import {
  MAP_POLL_MS,
  SUBSYSTEMS_POLL_MS,
  createLiveTelemetryFeed,
  probeBackend,
} from '../services/liveTelemetryFeed.js'
import { api } from '../services/apiClient.js'
import {
  TASK_API_ITEM,
  missionDayFor,
  toAlerts,
  toMapModel,
  toHistoryRows,
  toProtocolState,
  toSubsystems,
} from '../services/adapters.js'
import { useApiPoll } from '../hooks/useApiPoll.js'

const MissionContext = createContext(null)

// Where the numbers come from:
//   probing -> asking the backend whether it is there
//   live    -> polling the API (backend/docker-compose.yml running)
//   mock    -> the original client-side simulation, used when the API is down
export const FEED_MODE = { PROBING: 'probing', LIVE: 'live', MOCK: 'mock' }

function createActionId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function MissionProvider({ children }) {
  const [state, dispatch] = useReducer(missionReducer, null, () => createInitialState(new Date()))
  const [feedMode, setFeedMode] = useState(FEED_MODE.PROBING)
  const [backendError, setBackendError] = useState(null)

  // Both feeds satisfy the same interface (subscribe/setTargets/start/stop).
  const simulated = useMemo(
    () => createSimulatedTelemetryFeed({ initialReadings: BASELINE_READINGS, initialTargets: BASELINE_TARGETS }),
    [],
  )

  const live = useMemo(
    () =>
      createLiveTelemetryFeed({
        onError: (error) => setBackendError(error),
      }),
    [],
  )

  // -------------------------------------------------------------- feed picking
  useEffect(() => {
    let cancelled = false

    probeBackend().then(({ reachable }) => {
      if (cancelled) return
      setFeedMode(reachable ? FEED_MODE.LIVE : FEED_MODE.MOCK)
      if (!reachable) setBackendError(new Error('Backend unreachable — running the local simulation.'))
    })

    return () => {
      cancelled = true
    }
  }, [])

  const feed = feedMode === FEED_MODE.LIVE ? live : feedMode === FEED_MODE.MOCK ? simulated : null

  useEffect(() => {
    if (!feed) return undefined
    return feed.subscribe((frame) => dispatch({ type: ACTIONS.TELEMETRY_FRAME, frame }))
  }, [feed])

  useEffect(() => {
    // Targets are a mock-only concept; the live feed ignores them.
    if (feedMode === FEED_MODE.MOCK) simulated.setTargets(state.targets)
  }, [feedMode, simulated, state.targets])

  useEffect(() => {
    if (!feed) return undefined
    if (state.connection !== 'online') {
      feed.stop()
      return undefined
    }
    feed.start()
    return () => feed.stop()
  }, [feed, state.connection])

  // ------------------------------------------------------------ initial hydrate
  // The telemetry poll only covers environment + vitals. Alerts, checklists, the
  // mission and the scenario are seeded once on connect; every failure is
  // non-fatal so a partial backend still renders.
  useEffect(() => {
    if (feedMode !== FEED_MODE.LIVE) return undefined

    let cancelled = false

    async function hydrate() {
      // Alerts are not fetched here: the 15 s subsystem poll already owns them,
      // and fetching them twice on connect used to race the two hydrations.
      const results = await Promise.allSettled([
        api.checklists.list({ limit: 50 }),
        api.missions.current(),
        api.system.scenario(),
        api.environment.history({ limit: 60 }),
        api.health.history({ limit: 60 }),
      ])
      if (cancelled) return

      const [checklists, mission, scenario, envHistory, healthHistory] = results
      if (envHistory.status === 'fulfilled' || healthHistory.status === 'fulfilled') {
        // The charts used to start empty on every page load even though the engine
        // already had hours of samples; this seeds them with that window.
        dispatch({
          type: ACTIONS.HISTORY_HYDRATED,
          rows: toHistoryRows(
            envHistory.status === 'fulfilled' ? envHistory.value : null,
            healthHistory.status === 'fulfilled' ? healthHistory.value : null,
          ),
        })
      }
      if (checklists.status === 'fulfilled') {
        // The API's item ids (`cl-daily-1`) and the UI's task ids
        // (`log-daily`) live in different vocabularies; `toProtocolState`
        // translates between them instead of hoping the ids line up.
        dispatch({ type: ACTIONS.CHECKLISTS_HYDRATED, ...toProtocolState(checklists.value) })
      }
      if (mission.status === 'fulfilled') {
        // The API's `progress` is route completion (0-100), not the day. Mixing
        // the two is what produced "Day 38 of 121" while 38 % of the route was
        // done. The day comes from the mission clock.
        dispatch({
          type: ACTIONS.MISSION_HYDRATED,
          missionDay: missionDayFor(mission.value, { fallbackDay: MISSION.startingDay }),
        })
      }
      if (scenario.status === 'fulfilled') {
        dispatch({ type: ACTIONS.SCENARIO_HYDRATED, activeScenario: scenario.value.scenario })
      }
    }

    hydrate()
    return () => {
      cancelled = true
    }
  }, [feedMode])

  // ------------------------------------------------------------------- map poll
  // GET /map already returns the explorer fix, the planned route, every pin and
  // the positioned alerts, so the map page needs no other call. It replaces the
  // map slice only: alerts/checklists keep their own lifecycle.
  const loadMap = useMemo(
    () => async (signal) => {
      const payload = await api.map.get({ signal })
      dispatch({ type: ACTIONS.MAP_HYDRATED, map: toMapModel(payload) })
    },
    [],
  )

  useApiPoll(loadMap, {
    enabled: feedMode === FEED_MODE.LIVE && state.connection === 'online',
    intervalMs: MAP_POLL_MS,
    onError: setBackendError,
  })

  // ------------------------------------------------------------- subsystem poll
  // The subsystem cards join five payloads. The two robots come from the /map
  // poll rather than a second fetch of the same data. They are read through a ref
  // so the faster map poll never restarts this slower timer.
  const robotsRef = useRef(null)
  useEffect(() => {
    robotsRef.current = state.mapRobots
  }, [state.mapRobots])

  const loadSubsystems = useMemo(
    () => async (signal) => {
      // Alerts are fetched here too. They were only hydrated once at boot, so a
      // resolved or newly raised alert never reached the list. One poll now keeps
      // both the cards and the alert feed current.
      const [overview, energy, water, infrastructure, alerts] = await Promise.all([
        api.camp.overview({ signal }),
        api.camp.energy({ signal }),
        api.camp.water({ signal }),
        api.camp.infrastructure({ signal }),
        api.alerts.list({ status: 'active,acknowledged', limit: 100 }, { signal }),
      ])
      dispatch({ type: ACTIONS.ALERTS_HYDRATED, alerts: toAlerts(alerts) })
      dispatch({
        type: ACTIONS.SUBSYSTEMS_HYDRATED,
        subsystems: toSubsystems({
          overview,
          energy,
          water,
          infrastructure,
          robots: robotsRef.current,
          alerts,
        }),
      })
    },
    [],
  )

  useApiPoll(loadSubsystems, {
    enabled: feedMode === FEED_MODE.LIVE && state.connection === 'online',
    intervalMs: SUBSYSTEMS_POLL_MS,
    onError: setBackendError,
  })

  // Pull the alert list back from the server without waiting for the next poll.
  // Used right after a write so the card reflects what the backend actually did.
  const refreshAlerts = useMemo(
    () => async () => {
      if (feedMode !== FEED_MODE.LIVE) return
      try {
        const payload = await api.alerts.list({ status: 'active,acknowledged', limit: 100 })
        dispatch({ type: ACTIONS.ALERTS_HYDRATED, alerts: toAlerts(payload) })
      } catch (error) {
        setBackendError(error)
      }
    },
    [feedMode],
  )

  // ------------------------------------------------------------------- actions
  const actions = useMemo(() => {
    const stamped = (action) => ({ ...action, now: new Date().toISOString(), id: createActionId() })
    const isLive = () => feedMode === FEED_MODE.LIVE

    return {
      triggerScenario: (scenarioId) => {
        // The button has to react immediately. In live mode the reducer only marks
        // the scenario active and logs the event; the engine raises its own alerts
        // and the polls pick them up, so nothing is duplicated locally.
        dispatch(stamped({ type: ACTIONS.SCENARIO_TRIGGERED, scenarioId, live: isLive() }))
        if (isLive()) {
          api.system
            .setScenario(scenarioId)
            // Pull the alerts back straight away so the engine's new alert appears
            // without waiting for the next poll.
            .then(() => refreshAlerts())
            .catch((error) => setBackendError(error))
        }
      },

      acknowledgeAlert: (alertId) => {
        dispatch(stamped({ type: ACTIONS.ALERT_ACKNOWLEDGED, alertId }))
        if (isLive()) {
          api.alerts
            .acknowledge(alertId)
            // Pull the server's view straight back so the card shows the real
            // status instead of waiting for the next 15 s poll. A 409 means it
            // was already resolved server-side, so that refresh fixes it too.
            .then(() => refreshAlerts())
            .catch((error) => setBackendError(error))
        }
      },

      toggleTask: (taskId) => {
        // Compute the next value *before* dispatching: reading `state` after the
        // dispatch still sees the old value, so the PATCH used to send the
        // opposite of the click.
        const done = !state.taskStatus[taskId]
        dispatch({ type: ACTIONS.TASK_TOGGLED, taskId })
        const checklistId = state.checklistByItem?.[taskId]
        const itemId = TASK_API_ITEM[taskId]
        if (isLive() && checklistId && itemId) {
          api.checklists
            .setItem(checklistId, itemId, done)
            .catch((error) => {
              // A 409 means the checklist was completed server-side; roll the
              // optimistic flip back so the UI matches the backend.
              dispatch({ type: ACTIONS.TASK_TOGGLED, taskId })
              setBackendError(error)
            })
        }
      },

      setGearPacked: (itemId, packed) => dispatch({ type: ACTIONS.GEAR_PACKED_CHANGED, itemId, packed }),
      setGearDuration: (duration) => dispatch({ type: ACTIONS.GEAR_DURATION_CHANGED, duration }),

      setMissionState: (missionState) => dispatch(stamped({ type: ACTIONS.MISSION_STATE_CHANGED, missionState })),

      setNetworkOnline: (networkOnline) =>
        dispatch(stamped({ type: ACTIONS.NETWORK_STATUS_CHANGED, networkOnline })),

      setConnectionMode: (mode) => dispatch(stamped({ type: ACTIONS.CONNECTION_MODE_CHANGED, mode })),

      resetSimulation: () => {
        dispatch(stamped({ type: ACTIONS.SIMULATION_RESET }))
        if (isLive()) {
          // Scenario plus the two direct knobs. Speed stays as the operator set it.
          Promise.all([api.system.setScenario('normal'), api.system.setStorm(0), api.system.setHeat(0)])
            .catch((error) => setBackendError(error))
        }
      },

      // Only the transport mule can carry the explorer, so the recall control on
      // the map is always addressed to dev-robot-01.
      orderRescue: (target, reason) => api.robots.orderRescue('dev-robot-01', target, reason),
      checkin: (kind) => api.health.checkin(kind),
      dismissBackendError: () => setBackendError(null),
    }
  }, [feedMode, state.taskStatus, state.checklistByItem, refreshAlerts])

  useEffect(() => {
    const handleNetworkChange = (event) => actions.setNetworkOnline(event.type === 'online')
    window.addEventListener('online', handleNetworkChange)
    window.addEventListener('offline', handleNetworkChange)
    actions.setNetworkOnline(navigator.onLine)
    return () => {
      window.removeEventListener('online', handleNetworkChange)
      window.removeEventListener('offline', handleNetworkChange)
    }
  }, [actions])

  // Transient backend errors should fade instead of parking a banner forever.
  // The banner renders from the same state, so a poll failure during a demo shows
  // up for a few seconds and then clears itself.
  useEffect(() => {
    if (!backendError || feedMode !== FEED_MODE.LIVE) return undefined
    const timerId = setTimeout(() => setBackendError(null), 10000)
    return () => clearTimeout(timerId)
  }, [backendError, feedMode])

  // `reportError` lets a page surface a failed write in the same banner the polls
  // use, without each page growing its own error state.
  const value = useMemo(
    () => ({ state, feedMode, backendError, refreshAlerts, reportError: setBackendError, ...actions }),
    [state, feedMode, backendError, refreshAlerts, actions],
  )

  return <MissionContext.Provider value={value}>{children}</MissionContext.Provider>
}

export function useMission() {
  const context = useContext(MissionContext)
  if (!context) {
    throw new Error('useMission must be used inside MissionProvider')
  }
  return context
}
