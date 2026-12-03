'use client'

import { useState } from 'react'
import { Bot, CarFront, ChevronDown, Sun, Tent, Wind } from 'lucide-react'
import type { Equipment, EquipmentKind, EquipmentStatus } from '@/lib/star-command/protocols-types'
import { readinessTone } from '@/lib/star-command/readiness'
import { cn } from '@/lib/utils'
import { LevelBar, Panel, PanelHeader, StatusPill, type Tone } from '@/components/star-command/primitives'
import { CheckToggle } from './check-toggle'
import { useProtocols } from './protocols-provider'

const kindIcon: Record<EquipmentKind, typeof Sun> = {
  solar: Sun,
  wind: Wind,
  habitat: Tent,
  rover: CarFront,
  robot: Bot,
}

const statusTone: Record<EquipmentStatus, Tone> = {
  operational: 'nominal',
  attention: 'caution',
  standby: 'idle',
  fault: 'critical',
}

export function MaintenanceSection() {
  const { state, source, readiness } = useProtocols()
  const [open, setOpen] = useState<string | null>('robot')

  return (
    <Panel aria-labelledby="maintenance-title">
      <PanelHeader
        id="maintenance-title"
        eyebrow="02 · Camp systems"
        title="Equipment & Camp Maintenance"
        source={source}
        actions={
          <span className="font-mono text-xs tabular text-muted-foreground">
            {readiness.maintenanceDone}/{readiness.maintenanceTotal} tasks
          </span>
        }
      />
      <ul className="flex flex-col divide-y divide-border">
        {state.equipment.map((eq) => (
          <MaintenanceCard
            key={eq.id}
            equipment={eq}
            expanded={open === eq.id}
            onToggle={() => setOpen((cur) => (cur === eq.id ? null : eq.id))}
          />
        ))}
      </ul>
    </Panel>
  )
}

function MaintenanceCard({
  equipment: eq,
  expanded,
  onToggle,
}: {
  equipment: Equipment
  expanded: boolean
  onToggle: () => void
}) {
  const { toggleMaintenance } = useProtocols()
  const Icon = kindIcon[eq.kind]
  const tone = statusTone[eq.status]
  const done = eq.tasks.filter((t) => t.done).length
  const panelId = `maint-${eq.id}`

  return (
    <li className="flex flex-col">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors hover:bg-panel-raised/60 focus-visible:bg-panel-raised focus-visible:outline-none"
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-lg border',
              tone === 'critical' ? 'border-destructive/40 text-destructive' : 'border-border text-primary',
              'bg-background',
            )}
            aria-hidden
          >
            <Icon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-foreground">{eq.name}</span>
              <StatusPill tone={tone}>{eq.status}</StatusPill>
            </div>
            <span className="text-sm text-muted-foreground">{eq.statusNote}</span>
          </div>
          <ChevronDown
            className={cn('mt-2 size-4 shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-180')}
            aria-hidden
          />
        </div>

        <div className="grid grid-cols-3 gap-3 pl-13">
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{eq.chargeLabel}</span>
            {eq.chargePct === null ? (
              <span className="font-mono text-sm text-muted-foreground">n/a</span>
            ) : (
              <>
                <span className={cn('font-mono text-sm font-semibold tabular', eq.chargePct < 25 ? 'text-destructive' : 'text-foreground')}>
                  {eq.chargePct}%
                </span>
                <LevelBar value={eq.chargePct} tone={readinessTone(eq.chargePct)} />
              </>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Last inspection</span>
            <span className="font-mono text-sm tabular text-foreground">{eq.lastInspection}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Next maintenance</span>
            <span className={cn('font-mono text-sm tabular', eq.maintenanceDueSoon ? 'text-primary' : 'text-foreground')}>
              {eq.nextMaintenance}
            </span>
          </div>
        </div>
        <span className="pl-13 font-mono text-xs tabular text-muted-foreground">
          Checklist {done}/{eq.tasks.length} · {expanded ? 'Hide tasks' : 'Show tasks'}
        </span>
      </button>

      {expanded && (
        <div id={panelId} className="flex flex-col gap-4 border-t border-border bg-background/40 px-5 py-4">
          <dl className="grid grid-cols-3 gap-3">
            {eq.specs.map((s) => (
              <div key={s.label} className="flex flex-col gap-0.5 rounded-md bg-panel-raised px-3 py-2">
                <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{s.label}</dt>
                <dd className="font-mono text-sm tabular text-foreground">{s.value}</dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col gap-3" aria-label={`${eq.name} maintenance checklist`}>
            {eq.tasks.map((t) => (
              <li key={t.id} className="flex items-start gap-3">
                <CheckToggle
                  checked={t.done}
                  onToggle={() => toggleMaintenance(eq.id, t.id)}
                  label={`${t.label} — ${t.done ? 'mark not done' : 'mark done'}`}
                />
                <div className="flex flex-col">
                  <span className={cn('text-sm font-medium', t.done ? 'text-muted-foreground line-through' : 'text-foreground')}>
                    {t.label}
                  </span>
                  <span className="text-sm leading-relaxed text-muted-foreground">{t.detail}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}
