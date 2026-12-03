'use client'

import { Cpu, RefreshCw, ScanLine, UserCheck } from 'lucide-react'
import { useTimeline } from '@/lib/star-command/hooks'
import { formatTime } from '@/lib/star-command/format'
import type { TimelineEventKind } from '@/lib/star-command/types'
import { cn } from '@/lib/utils'
import { Panel, PanelHeader, PanelSkeleton } from './primitives'

const kindConfig: Record<TimelineEventKind, { icon: React.ComponentType<{ className?: string }>; label: string; color: string }> = {
  sync: { icon: RefreshCw, label: 'Sync', color: 'text-muted-foreground' },
  'check-in': { icon: UserCheck, label: 'Check-in', color: 'text-foreground' },
  sensor: { icon: ScanLine, label: 'Sensor', color: 'text-primary' },
  system: { icon: Cpu, label: 'System', color: 'text-muted-foreground' },
}

export function ActivityTimeline() {
  const { data } = useTimeline()
  if (!data) return <PanelSkeleton className="h-96" />
  return (
    <Panel aria-labelledby="timeline-title">
      <PanelHeader id="timeline-title" eyebrow="05 · Log" title="Mission Activity" source={data.source} />
      <ol className="flex flex-col px-5 py-4">
        {data.data.map((e, i) => {
          const cfg = kindConfig[e.kind]
          const Icon = cfg.icon
          const last = i === data.data.length - 1
          return (
            <li key={e.id} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-panel-raised">
                  <Icon className={cn('size-3.5', cfg.color)} />
                </div>
                {!last && <div className="w-px flex-1 bg-border" aria-hidden />}
              </div>
              <div className={cn('flex min-w-0 flex-1 flex-col gap-0.5', !last && 'pb-5')}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">{e.title}</span>
                  <time dateTime={e.timestamp} className="shrink-0 font-mono text-xs tabular text-muted-foreground">
                    {formatTime(e.timestamp)}
                  </time>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/80">{cfg.label}</span>
                <p className="text-sm leading-relaxed text-muted-foreground">{e.detail}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
