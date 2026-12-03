'use client'

import { createContext, useContext, useMemo, useReducer } from 'react'
import { useEquipment, useGearTemplates, useProtocolTasks } from '@/lib/star-command/hooks'
import {
  getSavedGearChecklist,
  saveGearChecklist,
  setMaintenanceTaskDone,
  setProtocolTaskCompletion,
} from '@/lib/star-command/protocols-api'
import type { Equipment, GearItem, GearTemplate, ProtocolTask } from '@/lib/star-command/protocols-types'
import type { DataSource } from '@/lib/star-command/types'
import { computeReadiness, type Readiness } from '@/lib/star-command/readiness'
import { PanelSkeleton } from '@/components/star-command/primitives'

interface State {
  tasks: ProtocolTask[]
  equipment: Equipment[]
  templates: GearTemplate[]
  activeTemplateId: string
  gear: GearItem[]
  dirty: boolean
  savedAt: string | null
}

type Action =
  | { type: 'toggle-task'; id: string; at: string }
  | { type: 'toggle-maintenance'; equipmentId: string; taskId: string }
  | { type: 'select-template'; id: string }
  | { type: 'toggle-packed'; id: string }
  | { type: 'set-quantity'; id: string; quantity: number }
  | { type: 'remove-item'; id: string }
  | { type: 'add-item'; item: GearItem }
  | { type: 'set-all-packed'; category: GearItem['category']; packed: boolean }
  | { type: 'reset-gear' }
  | { type: 'saved'; at: string }

const templateItems = (templates: GearTemplate[], id: string) =>
  structuredClone(templates.find((t) => t.id === id)?.items ?? [])

function gearChange(state: State, gear: GearItem[]): State {
  return { ...state, gear, dirty: true }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'toggle-task':
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.id
            ? { ...t, completed: !t.completed, lastCompletedAt: !t.completed ? action.at : t.lastCompletedAt }
            : t,
        ),
      }
    case 'toggle-maintenance':
      return {
        ...state,
        equipment: state.equipment.map((e) =>
          e.id === action.equipmentId
            ? { ...e, tasks: e.tasks.map((t) => (t.id === action.taskId ? { ...t, done: !t.done } : t)) }
            : e,
        ),
      }
    case 'select-template': {
      const saved = getSavedGearChecklist(action.id)
      return {
        ...state,
        activeTemplateId: action.id,
        gear: saved ? structuredClone(saved.items) : templateItems(state.templates, action.id),
        savedAt: saved?.savedAt ?? null,
        dirty: false,
      }
    }
    case 'toggle-packed':
      return gearChange(
        state,
        state.gear.map((i) => (i.id === action.id ? { ...i, packed: !i.packed } : i)),
      )
    case 'set-quantity':
      return gearChange(
        state,
        state.gear.map((i) => (i.id === action.id ? { ...i, quantity: Math.max(1, Math.min(999, action.quantity)) } : i)),
      )
    case 'remove-item':
      return gearChange(
        state,
        state.gear.filter((i) => i.id !== action.id),
      )
    case 'add-item':
      return gearChange(state, [...state.gear, action.item])
    case 'set-all-packed':
      return gearChange(
        state,
        state.gear.map((i) => (i.category === action.category ? { ...i, packed: action.packed } : i)),
      )
    case 'reset-gear':
      return { ...state, gear: templateItems(state.templates, state.activeTemplateId), dirty: true }
    case 'saved':
      return { ...state, dirty: false, savedAt: action.at }
  }
}

interface ProtocolsContextValue {
  state: State
  readiness: Readiness
  source: DataSource
  toggleTask: (id: string) => void
  toggleMaintenance: (equipmentId: string, taskId: string) => void
  selectTemplate: (id: string) => void
  togglePacked: (id: string) => void
  setQuantity: (id: string, quantity: number) => void
  removeItem: (id: string) => void
  addItem: (item: Omit<GearItem, 'id' | 'packed'>) => void
  setAllPacked: (category: GearItem['category'], packed: boolean) => void
  resetGear: () => void
  saveGear: () => Promise<void>
}

const ProtocolsContext = createContext<ProtocolsContextValue | null>(null)

export function useProtocols() {
  const ctx = useContext(ProtocolsContext)
  if (!ctx) throw new Error('useProtocols must be used inside <ProtocolsProvider>')
  return ctx
}

export function ProtocolsProvider({ children }: { children: React.ReactNode }) {
  const tasks = useProtocolTasks()
  const equipment = useEquipment()
  const templates = useGearTemplates()

  if (tasks.error || equipment.error || templates.error) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/40 bg-card px-5 py-4 text-sm text-destructive">
        Protocol data could not be loaded. Check the mission backend connection and retry.
      </div>
    )
  }

  if (!tasks.data || !equipment.data || !templates.data) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading mission protocols">
        <PanelSkeleton className="h-40" />
        <div className="grid gap-6 xl:grid-cols-2">
          <PanelSkeleton className="h-[560px]" />
          <PanelSkeleton className="h-[560px]" />
        </div>
      </div>
    )
  }

  const source: DataSource = [tasks.data, equipment.data, templates.data].every((r) => r.source === 'connected')
    ? 'connected'
    : 'simulated'

  return (
    <ProtocolsStore
      source={source}
      initial={{
        tasks: tasks.data.data,
        equipment: equipment.data.data,
        templates: templates.data.data,
        activeTemplateId: templates.data.data[0]?.id ?? '',
        gear: structuredClone(templates.data.data[0]?.items ?? []),
        dirty: false,
        savedAt: null,
      }}
    >
      {children}
    </ProtocolsStore>
  )
}

function ProtocolsStore({
  initial,
  source,
  children,
}: {
  initial: State
  source: DataSource
  children: React.ReactNode
}) {
  const [state, dispatch] = useReducer(reducer, initial)
  const readiness = useMemo(
    () => computeReadiness(state.tasks, state.equipment, state.gear),
    [state.tasks, state.equipment, state.gear],
  )

  const value: ProtocolsContextValue = {
    state,
    readiness,
    source,
    toggleTask: (id) => {
      const task = state.tasks.find((t) => t.id === id)
      dispatch({ type: 'toggle-task', id, at: new Date().toISOString() })
      if (task) void setProtocolTaskCompletion(id, !task.completed)
    },
    toggleMaintenance: (equipmentId, taskId) => {
      const done = state.equipment.find((e) => e.id === equipmentId)?.tasks.find((t) => t.id === taskId)?.done
      dispatch({ type: 'toggle-maintenance', equipmentId, taskId })
      void setMaintenanceTaskDone(equipmentId, taskId, !done)
    },
    selectTemplate: (id) => dispatch({ type: 'select-template', id }),
    togglePacked: (id) => dispatch({ type: 'toggle-packed', id }),
    setQuantity: (id, quantity) => dispatch({ type: 'set-quantity', id, quantity }),
    removeItem: (id) => dispatch({ type: 'remove-item', id }),
    addItem: (item) =>
      dispatch({ type: 'add-item', item: { ...item, id: `custom-${crypto.randomUUID()}`, packed: false } }),
    setAllPacked: (category, packed) => dispatch({ type: 'set-all-packed', category, packed }),
    resetGear: () => dispatch({ type: 'reset-gear' }),
    saveGear: async () => {
      const res = await saveGearChecklist(state.activeTemplateId, state.gear)
      dispatch({ type: 'saved', at: res.data.savedAt })
    },
  }

  return <ProtocolsContext.Provider value={value}>{children}</ProtocolsContext.Provider>
}
