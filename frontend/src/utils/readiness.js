import { GEAR_CATEGORIES } from '../data/gear.js'
import { CHECKLIST_SECTIONS, MAINTENANCE_GROUPS } from '../data/protocols.js'
import { addDays, endOfDay } from './format.js'

const ALL_TASKS = [
  ...CHECKLIST_SECTIONS.flatMap((section) => section.tasks),
  ...MAINTENANCE_GROUPS.flatMap((group) => group.tasks),
]

const BATTERY_MIN_PERCENT = 25

export function dueDateFor(task, now) {
  return addDays(endOfDay(now), task.dueInDays)
}

export function isTaskOverdue(task, done, now) {
  return !done && dueDateFor(task, now) < now
}

export function taskStats(taskStatus, now) {
  const total = ALL_TASKS.length
  const completed = ALL_TASKS.filter((task) => taskStatus[task.id]).length
  const overdue = ALL_TASKS.filter((task) => isTaskOverdue(task, taskStatus[task.id], now)).length
  return {
    total,
    completed,
    pending: total - completed,
    overdue,
    completionPct: Math.round((completed / total) * 100),
  }
}

export function requiredQuantity(item, duration) {
  return item.kind === 'consumable' ? item.perDay * duration : 1
}

export function buildGearItems(packed, duration) {
  return GEAR_CATEGORIES.flatMap((category) =>
    category.items.map((item) => {
      const required = requiredQuantity(item, duration)
      const packedValue = packed[item.id] ?? 0
      return {
        ...item,
        categoryId: category.id,
        categoryTitle: category.title,
        required,
        packed: packedValue,
        satisfied: packedValue >= required,
      }
    }),
  )
}

function describeItem(item) {
  if (item.kind === 'consumable') {
    return `${item.label}: ${item.packed} of ${item.required} ${item.unit} packed`
  }
  return `${item.label} not packed`
}

export function readinessReport({ gear, subsystems, alerts }) {
  const items = buildGearItems(gear.packed, gear.duration)
  const inCategory = (categoryId) => items.filter((item) => item.categoryId === categoryId)
  const essentialMissing = items.filter((item) => item.essential && !item.satisfied)
  const packedCount = items.filter((item) => item.satisfied).length
  const packingPct = Math.round((packedCount / items.length) * 100)

  const batteryReady =
    inCategory('power').every((item) => item.satisfied) &&
    subsystems.qrx16.value >= BATTERY_MIN_PERCENT &&
    subsystems.ch2019.value >= BATTERY_MIN_PERCENT

  const commsReady =
    inCategory('comms')
      .filter((item) => item.essential)
      .every((item) => item.satisfied) && subsystems.communications.status !== 'critical'

  const connectorsReady = inCategory('connectors')
    .filter((item) => item.essential)
    .every((item) => item.satisfied)

  const foodWaterReady = items
    .filter((item) => item.kind === 'consumable' && ['water', 'food', 'medical'].includes(item.categoryId))
    .every((item) => item.satisfied)

  const checks = [
    {
      id: 'packing',
      label: 'Packing completion',
      ready: packingPct === 100,
      value: packingPct,
      detail: `${packedCount} of ${items.length} items packed`,
    },
    {
      id: 'battery',
      label: 'Battery readiness',
      ready: batteryReady,
      detail: batteryReady ? 'Packs and rover dock charged' : 'Packs incomplete or robot batteries low',
    },
    {
      id: 'comms',
      label: 'Communication readiness',
      ready: commsReady,
      detail: commsReady ? 'Essential radios packed and link healthy' : 'Essential comms gear missing or link degraded',
    },
    {
      id: 'connectors',
      label: 'Connector compatibility',
      ready: connectorsReady,
      detail: connectorsReady ? 'Connector kit covers rover and solar' : 'Connector kit not packed',
    },
    {
      id: 'food-water',
      label: 'Food and water sufficiency',
      ready: foodWaterReady,
      detail: `Sized for ${gear.duration} day${gear.duration > 1 ? 's' : ''}`,
    },
  ]

  const blockers = [
    ...essentialMissing.map(describeItem),
    ...(subsystems.qrx16.value < BATTERY_MIN_PERCENT ? [`QrX16 battery at ${subsystems.qrx16.value}%`] : []),
    ...(subsystems.ch2019.value < BATTERY_MIN_PERCENT ? [`CH2019 battery at ${subsystems.ch2019.value}%`] : []),
    ...(alerts.some((alert) => alert.status === 'active' && alert.severity === 'critical')
      ? ['Open critical alert at HQ']
      : []),
  ]

  return { items, checks, blockers, packingPct, go: blockers.length === 0 }
}
