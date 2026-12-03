'use client'

import { useMissionStatus } from '@/lib/star-command/hooks'
import { pad2 } from '@/lib/star-command/format'
import { readinessTone } from '@/lib/star-command/readiness'
import { cn } from '@/lib/utils'
import { DataSourceBadge, LevelBar, toneText } from '@/components/star-command/primitives'
import { useProtocols } from './protocols-provider'

export function ProtocolsHeader() {
  const { readiness, source } = useProtocols()
  const { data } = useMissionStatus()
  const day = data?.data.day ?? 1
  const totalDays = data?.data.totalDays ?? 121
  const tone = readinessTone(readiness.overall)

  return (
    <section
      aria-labelledby="protocols-title"
      className="flex flex-col gap-6 rounded-xl border border-border bg-card px-5 py-6 md:px-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Module · Operations
          </span>
          <h1
            id="protocols-title"
            className="text-2xl font-semibold uppercase tracking-[0.06em] text-foreground text-balance md:text-3xl"
          >
            Mission Protocols &amp; Maintenance
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty">
            Operational readiness, scientific routines and expedition preparation.
          </p>
        </div>
        <DataSourceBadge source={source} />
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-4">
        <div className="flex flex-col gap-1 bg-panel-raised px-4 py-3">
          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Mission day</dt>
          <dd className="font-mono text-2xl font-semibold tabular text-foreground">
            <span className="text-primary">{pad2(day)}</span>
            <span className="text-base text-muted-foreground"> / {totalDays}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-2 bg-panel-raised px-4 py-3">
          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Overall readiness</dt>
          <dd className="flex flex-col gap-2">
            <span className={cn('font-mono text-2xl font-semibold tabular', toneText[tone])}>
              {readiness.overall}%
            </span>
            <LevelBar value={readiness.overall} tone={tone} />
          </dd>
        </div>
        <div className="flex flex-col gap-1 bg-panel-raised px-4 py-3">
          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Pending tasks</dt>
          <dd className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular text-foreground">{readiness.pendingTasks}</span>
            {readiness.overdueTasks > 0 && (
              <span className="font-mono text-xs uppercase tracking-[0.12em] text-destructive">
                {readiness.overdueTasks} overdue
              </span>
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-1 bg-panel-raised px-4 py-3">
          <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Completed tasks</dt>
          <dd className="font-mono text-2xl font-semibold tabular text-foreground">
            {readiness.completedTasks}
            <span className="text-base text-muted-foreground"> / {readiness.totalTasks}</span>
          </dd>
        </div>
      </dl>
    </section>
  )
}
