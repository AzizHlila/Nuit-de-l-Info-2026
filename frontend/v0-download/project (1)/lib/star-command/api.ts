import { store } from './simulation-store'
import type {
  AlertStatus,
  MissionAlert,
  MissionStatus,
  SourcedResponse,
  Subsystem,
  TimelineEvent,
  VigilanceSnapshot,
} from './types'

/**
 * Base URL of the future FastAPI backend. When unset, every service function
 * returns simulated data and labels it as such so the UI never presents mock
 * values as live telemetry.
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_STAR_COMMAND_API_URL

export const isBackendConfigured = Boolean(API_BASE_URL)

export function simulated<T>(data: T): SourcedResponse<T> {
  return { data: structuredClone(data), source: 'simulated', fetchedAt: new Date().toISOString() }
}

export async function request<T>(path: string, init?: RequestInit): Promise<SourcedResponse<T>> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!res.ok) {
    throw new Error(`Star Command API ${path} failed with ${res.status}`)
  }
  const data = (await res.json()) as T
  return { data, source: 'connected', fetchedAt: new Date().toISOString() }
}

export async function getMissionStatus(): Promise<SourcedResponse<MissionStatus>> {
  if (!API_BASE_URL) return simulated(store.mission)
  return request<MissionStatus>('/api/v1/mission/status')
}

export async function getVigilance(): Promise<SourcedResponse<VigilanceSnapshot>> {
  if (!API_BASE_URL) return simulated(store.vigilance)
  return request<VigilanceSnapshot>('/api/v1/explorer/vigilance')
}

export async function getAlerts(): Promise<SourcedResponse<MissionAlert[]>> {
  if (!API_BASE_URL) return simulated(store.alerts)
  return request<MissionAlert[]>('/api/v1/alerts')
}

async function updateAlertStatus(id: string, status: AlertStatus, action: string) {
  if (!API_BASE_URL) {
    store.alerts = store.alerts.map((a) => (a.id === id ? { ...a, status } : a))
    return simulated(store.alerts.find((a) => a.id === id)!)
  }
  return request<MissionAlert>(`/api/v1/alerts/${id}/${action}`, { method: 'POST' })
}

export function acknowledgeAlert(id: string) {
  return updateAlertStatus(id, 'acknowledged', 'acknowledge')
}

export function escalateAlert(id: string) {
  return updateAlertStatus(id, 'escalated', 'escalate')
}

export async function getSubsystems(): Promise<SourcedResponse<Subsystem[]>> {
  if (!API_BASE_URL) return simulated(store.subsystems)
  return request<Subsystem[]>('/api/v1/subsystems')
}

export async function getTimeline(): Promise<SourcedResponse<TimelineEvent[]>> {
  if (!API_BASE_URL) return simulated(store.timeline)
  return request<TimelineEvent[]>('/api/v1/timeline')
}
