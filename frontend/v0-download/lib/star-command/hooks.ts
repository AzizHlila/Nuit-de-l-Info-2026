'use client'

import useSWR from 'swr'
import { getAlerts, getMissionStatus, getSubsystems, getTimeline, getVigilance } from './api'
import { getEquipment, getGearTemplates, getProtocolTasks } from './protocols-api'
import { getEventLog, getSimulationState, getTelemetry } from './simulation-api'

const opts = { revalidateOnFocus: false }

export const useMissionStatus = () => useSWR('mission-status', getMissionStatus, opts)
export const useVigilance = () => useSWR('vigilance', getVigilance, opts)
export const useAlerts = () => useSWR('alerts', getAlerts, opts)
export const useSubsystems = () => useSWR('subsystems', getSubsystems, opts)
export const useTimeline = () => useSWR('timeline', getTimeline, opts)
export const useProtocolTasks = () => useSWR('protocol-tasks', getProtocolTasks, opts)
export const useEquipment = () => useSWR('equipment', getEquipment, opts)
export const useGearTemplates = () => useSWR('gear-templates', getGearTemplates, opts)
export const useSimulationState = () => useSWR('simulation-state', getSimulationState, opts)
export const useTelemetry = () => useSWR('telemetry', getTelemetry, opts)
export const useEventLog = () => useSWR('event-log', getEventLog, opts)
