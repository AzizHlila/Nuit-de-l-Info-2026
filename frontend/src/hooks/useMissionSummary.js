import { useMemo } from 'react'
import { useMission } from '../context/MissionContext.jsx'
import { deriveMissionSummary } from '../utils/missionSummary.js'

export function useMissionSummary(now) {
  const { state } = useMission()
  return useMemo(() => deriveMissionSummary(state, now), [state, now])
}
