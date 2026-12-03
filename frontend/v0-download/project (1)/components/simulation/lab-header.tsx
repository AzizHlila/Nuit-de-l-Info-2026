'use client'

import { useSimulationState } from '@/lib/star-command/hooks'
import { formatTime } from '@/lib/star-command/format'
import { scenarioById, scenarioLabel } from '@/lib/star-command/scenarios'
import { cn } from '@/lib/utils'
import { DataSourceBadge, PanelSkeleton, StatusPill } from '@/components/star-command/primitives'
import { scenarioTone } from './sim-primitives'

export function LabHeader() {
  const { data } = useSimulationState()
  if (!data) return <PanelSkeleton className="h-48" />

  const sim = data.data
  const def = sim.scenario === 'baseline' ? null : scenarioById[sim.scenario]
  const tone = def ? scenarioTone[def.severity] : 'idle'
  const linkTone = sim.link === 'online' ? 'caution' : 'critical'

  return (
    <section
      aria-labelledby="lab-title"
      className="relative overflow-hidden rounded-xl border border-border bg-card px-5 py-6 md:px-6"
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Module · Telemetry
            </span>
            <h1
              id="lab-title"
              className="text-2xl font-bold tracking-[0.06em] text-foreground text-balance md:text-3xl"
            >
              TELEMETRY &amp; SIMULATION LAB
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty">
              Environmental intelligence, physiological monitoring and real-time scenario testing.
            </p>
          </div>
          <DataSourceBadge source={data.source} />
        </div>

        <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-border lg:grid-cols-4">
          <Stat label="Telemetry link">
            <StatusPill tone={linkTone}>{sim.link}</StatusPill>
          </Stat>
          <Stat label="Last sensor update">
            <span className="font-mono text-lg font-semibold tabular text-foreground">{formatTime(sim.clock)} UTC</span>
          </Stat>
          <Stat label="Active sensors">
            <span className="font-mono text-lg font-semibold tabular text-foreground">
              <span className={cn(sim.activeSensors < sim.totalSensors && 'text-primary')}>{sim.activeSensors}</span>
              <span className="text-muted-foreground"> / {sim.totalSensors}</span>
            </span>
          </Stat>
          <Stat label="Simulation state">
            <span className="flex items-center gap-2">
              <span className="relative flex size-2" aria-hidden>
                {def && def.severity !== 'nominal' && (
                  <span
                    className={cn(
                      'absolute inline-flex size-full animate-ping rounded-full opacity-60',
                      tone === 'critical' ? 'bg-destructive' : 'bg-primary',
                    )}
                  />
                )}
                <span
                  className={cn(
                    'relative inline-flex size-2 rounded-full',
                    tone === 'critical' ? 'bg-destructive' : tone === 'caution' ? 'bg-primary' : tone === 'nominal' ? 'bg-foreground' : 'bg-muted-foreground',
                  )}
                />
              </span>
              <span
                className={cn(
                  'text-base font-semibold',
                  tone === 'critical' ? 'text-destructive' : tone === 'caution' ? 'text-primary' : 'text-foreground',
                )}
              >
                {scenarioLabel(sim.scenario)}
              </span>
              {def && <span className="font-mono text-[10px] text-muted-foreground">{def.code}</span>}
            </span>
          </Stat>
        </dl>
      </div>
    </section>
  )
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-border p-4 odd:border-r max-lg:[&:nth-child(-n+2)]:border-b lg:border-r lg:last:border-r-0">
      <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
