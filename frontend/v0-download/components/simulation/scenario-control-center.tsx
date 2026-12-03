'use client'

import { useState } from 'react'
import { BatteryWarning, Bot, LoaderCircle, RotateCcw, ShieldAlert, Sun, ThermometerSun, Tornado } from 'lucide-react'
import { useSimulationState } from '@/lib/star-command/hooks'
import { formatTime } from '@/lib/star-command/format'
import { scenarioById, scenarios } from '@/lib/star-command/scenarios'
import type { ActivatableScenario, ScenarioDef } from '@/lib/star-command/simulation-types'
import { cn } from '@/lib/utils'
import { DataSourceBadge, PanelSkeleton } from '@/components/star-command/primitives'
import { ConfirmDialog } from './confirm-dialog'
import { SeverityMeter, scenarioTone } from './sim-primitives'
import { useScenarioActions } from './use-scenario-actions'

const icons: Record<ActivatableScenario, React.ComponentType<{ className?: string }>> = {
  normal: Sun,
  'extreme-heat': ThermometerSun,
  storm: Tornado,
  snake: ShieldAlert,
  'low-battery': BatteryWarning,
}

export function ScenarioControlCenter() {
  const { data } = useSimulationState()
  const { pending, activate, reset } = useScenarioActions()
  const [confirming, setConfirming] = useState<ScenarioDef | null>(null)

  if (!data) return <PanelSkeleton className="h-[30rem]" />
  const sim = data.data
  const busy = pending !== null

  function request(def: ScenarioDef) {
    if (def.requiresConfirm) setConfirming(def)
    else activate(def.id)
  }

  return (
    <section
      aria-labelledby="scenario-center-title"
      className="relative overflow-hidden rounded-xl border border-primary/40 bg-card"
    >
      <div
        className="h-1.5 w-full"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-45deg, var(--primary) 0 10px, transparent 10px 20px)',
        }}
        aria-hidden
      />
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border px-5 py-5 md:px-6">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">03 · Simulation mode</span>
          <h2
            id="scenario-center-title"
            className="text-xl font-bold tracking-[0.08em] text-foreground text-balance md:text-2xl"
          >
            SCENARIO CONTROL CENTER
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground text-pretty">
            Simulated demonstrations only. Activating a scenario rewrites the mock feed shown across Star Command — no
            commands are sent to field sensors, the rover or CH2019.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DataSourceBadge source={data.source} />
          <button
            type="button"
            onClick={reset}
            disabled={busy}
            className="flex items-center gap-2 rounded-md border border-border bg-panel-raised px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
          >
            {pending === 'normal' ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <RotateCcw className="size-3.5" aria-hidden />
            )}
            Reset to normal
          </button>
        </div>
      </header>

      <div className="grid gap-4 p-5 md:grid-cols-2 md:p-6 2xl:grid-cols-5">
        {scenarios.map((def) => (
          <ScenarioCard
            key={def.id}
            def={def}
            active={sim.scenario === def.id}
            pending={pending === def.id}
            disabled={busy}
            onActivate={() => request(def)}
          />
        ))}
      </div>

      <div className="grid gap-px border-t border-border bg-border sm:grid-cols-3">
        <StripCell label="Active scenario">
          {sim.scenario === 'baseline' ? 'Baseline feed (Day 01)' : `${scenarioById[sim.scenario].code} · ${scenarioById[sim.scenario].shortLabel}`}
        </StripCell>
        <StripCell label="Activated at">{sim.activatedAt ? `${formatTime(sim.activatedAt)} UTC` : '—'}</StripCell>
        <StripCell label="CH2019 detection">
          <span className="flex items-center gap-2">
            <Bot
              className={cn(
                'size-3.5',
                sim.ch2019.detection === 'reptile' ? 'text-destructive' : sim.ch2019.detection === 'offline' ? 'text-muted-foreground' : 'text-primary',
              )}
              aria-hidden
            />
            <span className={cn(sim.ch2019.detection === 'reptile' && 'text-destructive')}>
              {sim.ch2019.detection === 'reptile'
                ? `Reptile · ${sim.ch2019.distanceM} m ${sim.ch2019.bearing} · ${sim.ch2019.confidencePct}%`
                : sim.ch2019.detection === 'offline'
                  ? 'Camera offline'
                  : 'Perimeter clear'}
            </span>
            <span className="text-muted-foreground">· {sim.ch2019.mode} · {sim.ch2019.batteryPct}%</span>
          </span>
        </StripCell>
      </div>

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={confirming ? `Activate ${confirming.code}: ${confirming.title}?` : ''}
        description="This is a simulated emergency. It will raise alerts, change the explorer mission status and update telemetry across every Star Command page."
        confirmLabel="Activate scenario"
        destructive={confirming?.severity === 'critical'}
        onConfirm={() => confirming && activate(confirming.id)}
      >
        {confirming && (
          <ul className="flex flex-col gap-1.5 rounded-lg border border-border bg-background/50 p-3">
            {confirming.effects.map((e) => (
              <li key={e} className="flex items-center gap-2 font-mono text-xs text-foreground">
                <span className="size-1 rounded-full bg-primary" aria-hidden />
                {e}
              </li>
            ))}
          </ul>
        )}
      </ConfirmDialog>
    </section>
  )
}

function ScenarioCard({
  def,
  active,
  pending,
  disabled,
  onActivate,
}: {
  def: ScenarioDef
  active: boolean
  pending: boolean
  disabled: boolean
  onActivate: () => void
}) {
  const Icon = icons[def.id]
  const tone = scenarioTone[def.severity]
  const critical = tone === 'critical'

  return (
    <article
      className={cn(
        'flex flex-col gap-4 rounded-lg border p-4 transition-colors md:first:col-span-2 2xl:first:col-span-1',
        active
          ? critical
            ? 'border-destructive bg-destructive/10'
            : 'border-primary bg-primary/10'
          : 'border-border bg-background/40 hover:border-muted-foreground/50',
      )}
      aria-label={def.title}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            'flex size-11 items-center justify-center rounded-lg',
            critical ? 'bg-destructive/15 text-destructive' : tone === 'caution' ? 'bg-primary/15 text-primary' : 'bg-panel-raised text-foreground',
          )}
          aria-hidden
        >
          <Icon className="size-5" />
        </span>
        <div className="flex flex-col items-end gap-1.5">
          <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">{def.code}</span>
          {active && (
            <span
              className={cn(
                'flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em]',
                critical ? 'text-destructive' : 'text-primary',
              )}
            >
              <span className={cn('size-1.5 animate-pulse rounded-full', critical ? 'bg-destructive' : 'bg-primary')} aria-hidden />
              Running
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <h3 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground text-balance">{def.title}</h3>
        <p className="text-xs leading-relaxed text-muted-foreground text-pretty">{def.description}</p>
      </div>

      <ul className="flex flex-col gap-1">
        {def.effects.map((e) => (
          <li key={e} className="flex items-center gap-2 font-mono text-[11px] text-foreground/90">
            <span className={cn('size-1 shrink-0 rounded-full', critical ? 'bg-destructive' : 'bg-primary')} aria-hidden />
            {e}
          </li>
        ))}
      </ul>

      <div className="mt-auto flex flex-col gap-3 border-t border-border pt-3">
        <SeverityMeter severity={def.severity} />
        <button
          type="button"
          onClick={onActivate}
          disabled={disabled || active}
          aria-pressed={active}
          className={cn(
            'flex w-full items-center justify-center gap-2 rounded-md px-3 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] transition-opacity disabled:cursor-not-allowed',
            active
              ? 'border border-border bg-transparent text-muted-foreground'
              : critical
                ? 'bg-destructive text-destructive-foreground hover:opacity-90 disabled:opacity-50'
                : 'bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50',
          )}
        >
          {pending && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}
          {active ? 'Scenario active' : pending ? 'Activating…' : 'Activate scenario'}
        </button>
      </div>
    </article>
  )
}

function StripCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 bg-card px-5 py-3">
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</span>
      <span className="font-mono text-xs text-foreground">{children}</span>
    </div>
  )
}
