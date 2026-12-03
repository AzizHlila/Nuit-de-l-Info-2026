'use client'

import { Bot, Car, Droplet, Radio, Tent, Zap } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useSubsystems } from '@/lib/star-command/hooks'
import type { Subsystem, SubsystemStatus } from '@/lib/star-command/types'
import { LevelBar, Panel, PanelHeader, PanelSkeleton, StatusPill, toneStroke, type Tone } from './primitives'

const icons: Record<Subsystem['kind'], React.ComponentType<{ className?: string }>> = {
  energy: Zap,
  water: Droplet,
  habitat: Tent,
  comms: Radio,
  rover: Car,
  robot: Bot,
}

const statusTone: Record<SubsystemStatus, Tone> = {
  nominal: 'nominal',
  caution: 'caution',
  fault: 'critical',
  standby: 'idle',
}

function SparkTooltip({ active, payload }: { active?: boolean; payload?: { value: number }[] }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded border border-border bg-popover px-2 py-1 font-mono text-[11px] tabular text-foreground">
      {payload[0].value}
    </div>
  )
}

function SubsystemCard({ s }: { s: Subsystem }) {
  const Icon = icons[s.kind]
  const tone = statusTone[s.status]
  const levelTone: Tone = s.levelPct !== null && s.levelPct < 25 ? 'critical' : s.levelPct !== null && s.levelPct < 50 ? 'caution' : 'nominal'
  const trend = s.trend.map((v, i) => ({ i, v }))

  return (
    <article className="flex flex-col gap-4 rounded-lg border border-border bg-panel-raised p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-md bg-background">
            <Icon className="size-4 text-primary" />
          </div>
          <h3 className="text-sm font-semibold leading-tight text-foreground">{s.name}</h3>
        </div>
        <StatusPill tone={tone}>{s.status}</StatusPill>
      </header>

      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{s.levelLabel}</span>
          <span className="font-mono text-2xl font-semibold tabular text-foreground">
            {s.levelPct !== null ? `${s.levelPct}%` : s.primaryMetric.split(' ')[0]}
          </span>
        </div>
        <div className="h-10 w-24" aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend} barCategoryGap={2}>
              <Tooltip content={<SparkTooltip />} cursor={{ fill: 'var(--muted)' }} />
              <Bar dataKey="v" fill={toneStroke[tone === 'idle' ? 'idle' : levelTone === 'nominal' ? 'caution' : levelTone]} radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {s.levelPct !== null && <LevelBar value={s.levelPct} tone={levelTone === 'nominal' ? 'caution' : levelTone} />}

      <div className="flex flex-col gap-0.5 border-t border-border pt-3">
        <span className="text-xs text-foreground">{s.primaryMetric}</span>
        <span className="text-xs text-muted-foreground">{s.secondaryMetric}</span>
      </div>
    </article>
  )
}

export function SubsystemsGrid() {
  const { data } = useSubsystems()
  if (!data) return <PanelSkeleton className="h-96" />
  return (
    <Panel aria-labelledby="subsystems-title">
      <PanelHeader id="subsystems-title" eyebrow="04 · Snapshot" title="Subsystems & Rover" source={data.source} />
      <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">
        {data.data.map((s) => (
          <SubsystemCard key={s.id} s={s} />
        ))}
      </div>
    </Panel>
  )
}
