'use client'

import { useMemo, useState } from 'react'
import { FlaskConical, HeartPulse, Search, X } from 'lucide-react'
import { formatDateTime } from '@/lib/star-command/format'
import type { ProtocolCategory, ProtocolStatus } from '@/lib/star-command/protocols-types'
import { protocolStatus } from '@/lib/star-command/readiness'
import { cn } from '@/lib/utils'
import { Panel, PanelHeader, StatusPill, type Tone } from '@/components/star-command/primitives'
import { CheckToggle } from './check-toggle'
import { useProtocols } from './protocols-provider'

const categories: { id: ProtocolCategory; label: string; icon: typeof HeartPulse }[] = [
  { id: 'medical', label: 'Medical & physiological', icon: HeartPulse },
  { id: 'scientific', label: 'Scientific monitoring', icon: FlaskConical },
]

const statusTone: Record<ProtocolStatus, Tone> = { completed: 'nominal', pending: 'idle', overdue: 'critical' }

type CategoryFilter = 'all' | ProtocolCategory
type StatusFilter = 'all' | ProtocolStatus

export function ProtocolChecklist() {
  const { state, source, toggleTask } = useProtocols()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = { all: state.tasks.length, pending: 0, overdue: 0, completed: 0 }
    for (const t of state.tasks) counts[protocolStatus(t)]++
    return counts
  }, [state.tasks])

  const q = query.trim().toLowerCase()
  const visible = state.tasks.filter(
    (t) =>
      (category === 'all' || t.category === category) &&
      (status === 'all' || protocolStatus(t) === status) &&
      (!q || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)),
  )

  return (
    <Panel aria-labelledby="protocols-checklist">
      <PanelHeader id="protocols-checklist" eyebrow="01 · Routines" title="Scientific & Medical Protocols" source={source} />

      <div className="flex flex-col gap-3 border-b border-border px-5 py-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <label htmlFor="protocol-search" className="sr-only">
            Search protocols
          </label>
          <input
            id="protocol-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks…"
            className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Category"
            value={category}
            onChange={setCategory}
            options={[
              { value: 'all', label: 'All' },
              { value: 'medical', label: 'Medical' },
              { value: 'scientific', label: 'Scientific' },
            ]}
          />
          <Segmented
            label="Status"
            value={status}
            onChange={setStatus}
            options={(['all', 'overdue', 'pending', 'completed'] as const).map((s) => ({
              value: s,
              label: `${s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)} ${statusCounts[s]}`,
              critical: s === 'overdue' && statusCounts.overdue > 0,
            }))}
          />
        </div>
      </div>

      <div className="flex flex-col">
        {categories
          .filter((c) => category === 'all' || c.id === category)
          .map(({ id, label, icon: Icon }) => {
            const items = visible.filter((t) => t.category === id)
            if (!items.length) return null
            const done = state.tasks.filter((t) => t.category === id && t.completed).length
            const total = state.tasks.filter((t) => t.category === id).length
            return (
              <section key={id} aria-labelledby={`cat-${id}`} className="flex flex-col">
                <header className="flex items-center justify-between gap-2 bg-panel-raised px-5 py-2">
                  <h3 id={`cat-${id}`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Icon className="size-4 text-primary" aria-hidden />
                    {label}
                  </h3>
                  <span className="font-mono text-xs tabular text-muted-foreground">
                    {done}/{total} done
                  </span>
                </header>
                <ul className="flex flex-col divide-y divide-border">
                  {items.map((task) => {
                    const s = protocolStatus(task)
                    return (
                      <li
                        key={task.id}
                        className={cn(
                          'grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 px-5 py-4 md:grid-cols-[auto_minmax(0,1fr)_auto]',
                          s === 'overdue' && 'bg-destructive/5',
                        )}
                      >
                        <div className="pt-0.5">
                          <CheckToggle
                            checked={task.completed}
                            onToggle={() => toggleTask(task.id)}
                            label={`Mark ${task.name} as ${task.completed ? 'not completed' : 'completed'}`}
                            tone={s === 'overdue' ? 'critical' : 'primary'}
                          />
                        </div>
                        <div className="flex min-w-0 flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                'text-sm font-semibold',
                                task.completed ? 'text-muted-foreground line-through decoration-muted-foreground/50' : 'text-foreground',
                              )}
                            >
                              {task.name}
                            </span>
                            {task.critical && (
                              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
                                Critical
                              </span>
                            )}
                          </div>
                          <p className="text-sm leading-relaxed text-muted-foreground">{task.description}</p>
                          <p className="font-mono text-xs text-muted-foreground">
                            <span className="text-foreground">{task.schedule}</span>
                            <span aria-hidden> · </span>
                            Last done{' '}
                            {task.lastCompletedAt ? (
                              <time dateTime={task.lastCompletedAt} className="tabular">
                                {formatDateTime(task.lastCompletedAt)} UTC
                              </time>
                            ) : (
                              'never'
                            )}
                          </p>
                        </div>
                        <div className="col-start-2 md:col-start-auto md:pt-0.5">
                          <StatusPill tone={statusTone[s]}>{s}</StatusPill>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        {visible.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No tasks match the current filters.</p>
        )}
      </div>
    </Panel>
  )
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; critical?: boolean }[]
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-md px-3 py-1.5 font-mono text-xs uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === o.value
              ? 'bg-muted text-foreground'
              : o.critical
                ? 'text-destructive hover:bg-muted/60'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
