'use client'

import { useMemo, useState } from 'react'
import { Bot, Cpu, HeartPulse, Radio, ScrollText, Thermometer, Trash2 } from 'lucide-react'
import { useEventLog } from '@/lib/star-command/hooks'
import { formatTime } from '@/lib/star-command/format'
import type { LogEventType, LogSeverity, LogStatus } from '@/lib/star-command/simulation-types'
import { cn } from '@/lib/utils'
import { Panel, PanelHeader, PanelSkeleton, StatusPill } from '@/components/star-command/primitives'
import { ConfirmDialog } from './confirm-dialog'
import { logSeverityTone } from './sim-primitives'
import { useScenarioActions } from './use-scenario-actions'

const typeMeta: Record<LogEventType, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  environment: { label: 'Environment', icon: Thermometer },
  physiological: { label: 'Physiological', icon: HeartPulse },
  security: { label: 'Security', icon: Bot },
  equipment: { label: 'Equipment', icon: Cpu },
  scenario: { label: 'Scenario', icon: ScrollText },
  sync: { label: 'Sync', icon: Radio },
}

const severities: LogSeverity[] = ['critical', 'warning', 'advisory', 'info']
const statuses: LogStatus[] = ['open', 'acknowledged', 'resolved', 'logged']

export function EventLog() {
  const { data } = useEventLog()
  const { clearLog } = useScenarioActions()
  const [type, setType] = useState<LogEventType | 'all'>('all')
  const [severity, setSeverity] = useState<LogSeverity | 'all'>('all')
  const [status, setStatus] = useState<LogStatus | 'all'>('all')
  const [confirmClear, setConfirmClear] = useState(false)

  const events = data?.data
  const filtered = useMemo(
    () =>
      (events ?? []).filter(
        (e) =>
          (type === 'all' || e.type === type) &&
          (severity === 'all' || e.severity === severity) &&
          (status === 'all' || e.status === status),
      ),
    [events, type, severity, status],
  )

  if (!data || !events) return <PanelSkeleton className="h-[28rem]" />

  return (
    <Panel aria-labelledby="event-log-title">
      <PanelHeader
        id="event-log-title"
        eyebrow="04 · Log"
        title="Event & Telemetry Log"
        source={data.source}
        actions={
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            disabled={events.length === 0}
            className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-destructive hover:text-destructive disabled:opacity-40"
          >
            <Trash2 className="size-3.5" aria-hidden />
            Clear log
          </button>
        }
      />

      <div className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-3">
        <FilterSelect label="Event type" value={type} onChange={(v) => setType(v as LogEventType | 'all')}>
          <option value="all">All types</option>
          {(Object.keys(typeMeta) as LogEventType[]).map((t) => (
            <option key={t} value={t}>
              {typeMeta[t].label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Severity" value={severity} onChange={(v) => setSeverity(v as LogSeverity | 'all')}>
          <option value="all">All severities</option>
          {severities.map((s) => (
            <option key={s} value={s} className="capitalize">
              {s}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Status" value={status} onChange={(v) => setStatus(v as LogStatus | 'all')}>
          <option value="all">All statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </FilterSelect>
        <span className="ml-auto font-mono text-[11px] tabular text-muted-foreground" aria-live="polite">
          {filtered.length} of {events.length} events
        </span>
      </div>

      <div className="max-h-[28rem] overflow-auto">
        <table className="w-full min-w-[52rem] border-collapse text-left">
          <caption className="sr-only">Simulated event and telemetry log</caption>
          <thead className="sticky top-0 z-10 bg-panel-raised">
            <tr className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <th scope="col" className="px-5 py-2.5 font-medium">Timestamp</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Event type</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Source</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Description</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Severity</th>
              <th scope="col" className="px-5 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((e) => {
              const meta = typeMeta[e.type]
              const Icon = meta.icon
              return (
                <tr
                  key={e.id}
                  className={cn(
                    'border-t border-border align-top text-sm',
                    e.severity === 'critical' && e.status === 'open' && 'bg-destructive/5',
                  )}
                >
                  <td className="whitespace-nowrap px-5 py-3">
                    <span className="block font-mono text-xs tabular text-foreground">{formatTime(e.timestamp)} UTC</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{e.id}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <span className="flex items-center gap-1.5 text-xs text-foreground">
                      <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                      {meta.label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-muted-foreground">{e.source}</td>
                  <td className="px-3 py-3 text-xs leading-relaxed text-foreground text-pretty">{e.description}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <StatusPill tone={logSeverityTone[e.severity]}>{e.severity}</StatusPill>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    <span
                      className={cn(
                        'font-mono text-[11px] uppercase tracking-[0.12em]',
                        e.status === 'open' ? 'text-primary' : 'text-muted-foreground',
                      )}
                    >
                      {e.status}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            {events.length === 0 ? 'Log cleared. New events appear here when a scenario runs.' : 'No events match these filters.'}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear the event log?"
        description={`This removes all ${events.length} simulated log entries. Alerts and mission status are not affected.`}
        confirmLabel="Clear log"
        destructive
        onConfirm={clearLog}
      />
    </Panel>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs capitalize text-foreground focus-visible:outline-2 focus-visible:outline-primary"
      >
        {children}
      </select>
    </label>
  )
}
