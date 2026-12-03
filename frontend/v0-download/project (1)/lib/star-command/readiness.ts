import type { Equipment, GearItem, ProtocolStatus, ProtocolTask } from './protocols-types'

export function protocolStatus(task: ProtocolTask): ProtocolStatus {
  if (task.completed) return 'completed'
  return task.windowPassed ? 'overdue' : 'pending'
}

const pct = (part: number, whole: number) => (whole === 0 ? 100 : Math.round((part / whole) * 100))

export function computeReadiness(tasks: ProtocolTask[], equipment: Equipment[], gear: GearItem[]) {
  const completedTasks = tasks.filter((t) => t.completed).length
  const overdueTasks = tasks.filter((t) => protocolStatus(t) === 'overdue').length

  const maintenanceTasks = equipment.flatMap((e) => e.tasks)
  const maintenanceDone = maintenanceTasks.filter((t) => t.done).length

  const required = gear.filter((i) => i.required)
  const packedPct = pct(gear.filter((i) => i.packed).length, gear.length)
  const missing = required.filter((i) => !i.packed)

  const batteryItems = gear.filter((i) => i.tag === 'battery')
  const batteryGearPct = pct(batteryItems.filter((i) => i.packed).length, batteryItems.length)
  const charged = equipment.filter((e) => e.chargePct !== null && (e.kind === 'rover' || e.kind === 'robot' || e.kind === 'solar'))
  const fleetChargePct = charged.length
    ? Math.round(charged.reduce((s, e) => s + (e.chargePct ?? 0), 0) / charged.length)
    : 100
  const batteryPct = Math.round(batteryGearPct * 0.5 + fleetChargePct * 0.5)

  const connectors = gear.filter((i) => i.tag === 'connector')
  const connectorsPacked = connectors.filter((i) => i.packed).length

  const gearReadiness = Math.round(
    pct(required.length - missing.length, required.length) * 0.6 + batteryPct * 0.25 + pct(connectorsPacked, connectors.length) * 0.15,
  )
  const protocolPct = pct(completedTasks, tasks.length)
  const maintenancePct = pct(maintenanceDone, maintenanceTasks.length)
  const overall = Math.round(protocolPct * 0.3 + maintenancePct * 0.3 + gearReadiness * 0.4)

  return {
    completedTasks,
    pendingTasks: tasks.length - completedTasks,
    overdueTasks,
    totalTasks: tasks.length,
    protocolPct,
    maintenanceDone,
    maintenanceTotal: maintenanceTasks.length,
    maintenancePct,
    packedPct,
    batteryPct,
    batteryGearPct,
    fleetChargePct,
    connectorsPacked,
    connectorsTotal: connectors.length,
    missing,
    gearReadiness,
    overall,
  }
}

export type Readiness = ReturnType<typeof computeReadiness>

export const readinessTone = (value: number) => (value >= 80 ? 'nominal' : value >= 50 ? 'caution' : 'critical') as
  | 'nominal'
  | 'caution'
  | 'critical'
