'use client'

import { useState } from 'react'
import { Check, ChevronDown, Siren } from 'lucide-react'
import { acknowledgeAlert, escalateAlert } from '@/lib/star-command/api'
import { useAlerts } from '@/lib/star-command/hooks'
import { formatTime } from '@/lib/star-command/format'
import type { AlertSeverity, AlertStatus, MissionAlert } from '@/lib/star-command/types'
import { cn } from '@/lib/utils'
import { Panel, PanelHeader, PanelSkeleton, StatusPill, type Tone } from './primitives'

const severityTone: Record<AlertSeverity, Tone> = { critical: 'critical', warning: 'caution', advisory: 'idle' }
const statusTone: Record<AlertStatus, Tone> = { active: 'critical', acknowledged: 'nominal', escalated: 'caution' }

type Filter = 'all' | 'active'

export function AlertsFeed() {
  const { data, mutate } = useAlerts()
  const [filter, setFilter] = useState<Filter>('all')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)

  if (!data) return <PanelSkeleton className="h-[30rem]" />

  const alerts = [...data.data].sort((a, b) => b.timestamp.localeCompare(a.timestamp))
  const visible = filter === 'active' ? alerts.filter((a) => a.status === 'active') : alerts
  const activeCount = alerts.filter((a) => a.status === 'active').length

  async function act(alert: MissionAlert, action: 'ack' | 'escalate') {
    const nextStatus: AlertStatus = action === 'ack' ? 'acknowledged' : 'escalated'
    setPending(alert.id)
    try {
      await mutate(
        async (current) => {
          await (action === 'ack' ? acknowledgeAlert(alert.id) : escalateAlert(alert.id))
          return current && {
            ...current,
            data: current.data.map((a) => (a.id === alert.id ? { ...a, status: nextStatus } : a)),
          }
        },
        {
          optimisticData: (current) =>
            current
              ? { ...current, data: current.data.map((a) => (a.id === alert.id ? { ...a, status: nextStatus } : a)) }
              : current!,
          rollbackOnError: true,
          revalidate: false,
        },
      )
    } finally {
      setPending(null)
    }
  }

  return (
    <Panel aria-labelledby="alerts-title">
      <PanelHeader
        id="alerts-title"
        eyebrow="03 · Escalation"
        title="Active Alerts & Escalation Feed"
        source={data.source}
        actions={
          <div role="tablist" aria-label="Filter alerts" className="flex rounded-md border border-border p-0.5">
            {(['all', 'active'] as Filter[]).map((f) => (
              <button
                key={f}
                role="tab"
                type="button"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={cn(
                  'rounded px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em]',
                  filter === f ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {f === 'all' ? `All ${alerts.length}` : `Active ${activeCount}`}
              </button>
            ))}
          </div>
        }
      />
      <ol className="flex flex-col divide-y divide-border">
        {visible.length === 0 && (
          <li className="px-5 py-10 text-center text-sm text-muted-foreground">No active alerts. All items handled.</li>
        )}
        {visible.map((alert) => {
          const open = expanded === alert.id
          const tone = severityTone[alert.severity]
          const handled = alert.status !== 'active'
          return (
            <li key={alert.id} className={cn('flex flex-col gap-3 px-5 py-4', handled && 'opacity-70')}>
              <div className="flex items-start gap-3">
                <div className="flex w-12 shrink-0 flex-col items-start gap-1 pt-0.5">
                  <span className="font-mono text-xs font-medium tabular text-foreground">{formatTime(alert.timestamp)}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">{alert.id.replace('ALR-', '#')}</span>
                </div>
                <span
                  className={cn(
                    'mt-1 w-1 self-stretch rounded-full',
                    tone === 'critical' ? 'bg-destructive' : tone === 'caution' ? 'bg-primary' : 'bg-muted-foreground/50',
                  )}
                  aria-hidden
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{alert.title}</h3>
                    <StatusPill tone={tone}>{alert.severity}</StatusPill>
                    <StatusPill tone={statusTone[alert.status]}>{alert.status}</StatusPill>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{alert.description}</p>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground/80">
                    Source · {alert.origin}
                  </span>
                </div>
              </div>

              {open && (
                <div id={`alert-details-${alert.id}`} className="ml-16 flex flex-col gap-3 rounded-lg bg-panel-raised p-3">
                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {alert.details.map((d) => (
                      <div key={d.label} className="flex flex-col gap-0.5">
                        <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{d.label}</dt>
                        <dd className="font-mono text-sm tabular text-foreground">{d.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-primary">Recommended action</span>
                    <p className="text-sm leading-relaxed text-foreground">{alert.recommendedAction}</p>
                  </div>
                </div>
              )}

              <div className="ml-16 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={alert.status === 'acknowledged' || pending === alert.id}
                  onClick={() => act(alert, 'ack')}
                  className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                >
                  <Check className="size-3.5" />
                  {alert.status === 'acknowledged' ? 'Acknowledged' : 'Acknowledge'}
                </button>
                <button
                  type="button"
                  disabled={alert.status === 'escalated' || pending === alert.id}
                  onClick={() => act(alert, 'escalate')}
                  className="flex items-center gap-1.5 rounded-md border border-destructive/50 px-3 py-1.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground"
                >
                  <Siren className="size-3.5" />
                  {alert.status === 'escalated' ? 'Escalated' : 'Escalate'}
                </button>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`alert-details-${alert.id}`}
                  onClick={() => setExpanded(open ? null : alert.id)}
                  className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
                  {open ? 'Hide details' : 'View details'}
                </button>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
