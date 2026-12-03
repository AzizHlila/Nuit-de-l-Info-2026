import { isBackendConfigured, request, simulated } from './api'
import { mockEquipment, mockGearTemplates, mockProtocolTasks } from './protocols-mock'
import type { Equipment, GearItem, GearTemplate, ProtocolTask, SavedGearChecklist } from './protocols-types'

const savedChecklists = new Map<string, SavedGearChecklist>()

export async function getProtocolTasks() {
  if (!isBackendConfigured) return simulated(mockProtocolTasks)
  return request<ProtocolTask[]>('/api/v1/protocols/tasks')
}

export async function setProtocolTaskCompletion(id: string, completed: boolean) {
  if (!isBackendConfigured) {
    return simulated({ id, completed, completedAt: completed ? new Date().toISOString() : null })
  }
  return request<{ id: string; completed: boolean; completedAt: string | null }>(
    `/api/v1/protocols/tasks/${id}`,
    { method: 'PATCH', body: JSON.stringify({ completed }) },
  )
}

export async function getEquipment() {
  if (!isBackendConfigured) return simulated(mockEquipment)
  return request<Equipment[]>('/api/v1/maintenance/equipment')
}

export async function setMaintenanceTaskDone(equipmentId: string, taskId: string, done: boolean) {
  if (!isBackendConfigured) return simulated({ equipmentId, taskId, done })
  return request<{ equipmentId: string; taskId: string; done: boolean }>(
    `/api/v1/maintenance/equipment/${equipmentId}/tasks/${taskId}`,
    { method: 'PATCH', body: JSON.stringify({ done }) },
  )
}

export async function getGearTemplates() {
  if (!isBackendConfigured) return simulated(mockGearTemplates)
  return request<GearTemplate[]>('/api/v1/gear/templates')
}

export async function saveGearChecklist(templateId: string, items: GearItem[]) {
  const payload: SavedGearChecklist = { templateId, items, savedAt: new Date().toISOString() }
  if (!isBackendConfigured) {
    savedChecklists.set(templateId, structuredClone(payload))
    return simulated(payload)
  }
  return request<SavedGearChecklist>(`/api/v1/gear/checklists/${templateId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function getSavedGearChecklist(templateId: string) {
  return savedChecklists.get(templateId) ?? null
}
