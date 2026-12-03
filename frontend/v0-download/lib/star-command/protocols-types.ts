export type ProtocolCategory = 'medical' | 'scientific'
export type ProtocolStatus = 'pending' | 'completed' | 'overdue'

export interface ProtocolTask {
  id: string
  category: ProtocolCategory
  name: string
  description: string
  schedule: string
  /** True when the scheduled window has already passed for the current cycle. */
  windowPassed: boolean
  critical: boolean
  completed: boolean
  lastCompletedAt: string | null
}

export type EquipmentKind = 'solar' | 'wind' | 'habitat' | 'rover' | 'robot'
export type EquipmentStatus = 'operational' | 'attention' | 'fault' | 'standby'

export interface MaintenanceTask {
  id: string
  label: string
  detail: string
  done: boolean
}

export interface Equipment {
  id: string
  name: string
  kind: EquipmentKind
  status: EquipmentStatus
  statusNote: string
  chargePct: number | null
  chargeLabel: string
  lastInspection: string
  nextMaintenance: string
  maintenanceDueSoon: boolean
  specs: { label: string; value: string }[]
  tasks: MaintenanceTask[]
}

export type GearCategory = 'water' | 'food' | 'safety' | 'technical'
export type GearTag = 'battery' | 'connector'

export interface GearItem {
  id: string
  name: string
  category: GearCategory
  quantity: number
  unit: string
  packed: boolean
  required: boolean
  tag?: GearTag
}

export interface GearTemplate {
  id: string
  name: string
  durationDays: number
  description: string
  items: GearItem[]
}

export interface SavedGearChecklist {
  templateId: string
  items: GearItem[]
  savedAt: string
}
