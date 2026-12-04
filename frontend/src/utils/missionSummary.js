import { MOVEMENT_THRESHOLD } from '../data/mission.js'
import { minutesSince } from './format.js'
import { MISSION_STATE_META, SEVERITY_RANK, worstStatus } from './status.js'

export function heatstrokeIndex({ airTemp, groundTemp }) {
  const raw = (airTemp - 25) * 3.2 + (groundTemp - 45) * 0.4
  return Math.round(Math.min(100, Math.max(0, raw)))
}

export function heatRisk(index) {
  if (index >= 75) return { label: 'Extreme', status: 'critical' }
  if (index >= 50) return { label: 'High', status: 'warning' }
  if (index >= 25) return { label: 'Moderate', status: 'info' }
  return { label: 'Low', status: 'nominal' }
}

export function inactivityStatus(minutes) {
  if (minutes >= 40) return 'critical'
  if (minutes >= 20) return 'warning'
  return 'nominal'
}

export function deriveAlertness({ minutesInactive, bodyTemp, heartRate }) {
  if (minutesInactive >= 40) return { label: 'Check-in required', status: 'critical' }
  if (bodyTemp >= 38.5 || heartRate >= 110) return { label: 'Reduced', status: 'warning' }
  return { label: 'Alert', status: 'nominal' }
}

export function sortAlerts(alerts) {
  return [...alerts].sort((a, b) => {
    const aOpen = a.status === 'active' ? 0 : 1
    const bOpen = b.status === 'active' ? 0 : 1
    return (
      aOpen - bOpen ||
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      new Date(b.timestamp) - new Date(a.timestamp)
    )
  })
}

export function deriveMissionSummary(state, now) {
  const visibleAlerts = sortAlerts(state.alerts.filter((alert) => alert.status !== 'resolved'))
  const openAlerts = visibleAlerts.filter((alert) => alert.status === 'active')
  const minutesInactive = minutesSince(state.explorer.lastMovementAt, now)
  const heatIndex = heatstrokeIndex(state.environment)

  return {
    visibleAlerts,
    openAlertCount: openAlerts.length,
    overallStatus: worstStatus([
      ...openAlerts.map((alert) => alert.severity),
      ...Object.values(state.subsystems).map((subsystem) => subsystem.status),
    ]),
    heatIndex,
    heatRisk: heatRisk(heatIndex),
    minutesInactive,
    inactivity: inactivityStatus(minutesInactive),
    alertness: deriveAlertness({
      minutesInactive,
      bodyTemp: state.vitals.bodyTemp,
      heartRate: state.vitals.heartRate,
    }),
    isMoving: state.vitals.movement >= MOVEMENT_THRESHOLD,
    stateMeta: MISSION_STATE_META[state.missionState],
  }
}
