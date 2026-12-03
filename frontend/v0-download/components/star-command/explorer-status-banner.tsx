'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Droplets, Sun, Thermometer, Wind } from 'lucide-react'
import { useMissionStatus } from '@/lib/star-command/hooks'
import { formatTime } from '@/lib/star-command/format'
import type { MissionState } from '@/lib/star-command/types'
import { cn } from '@/lib/utils'
import { DataSourceBadge, PanelSkeleton, RadialGauge, StatusPill, type Tone } from './primitives'

const stateConfig: Record<MissionState, { label: string; tone: Tone; note: string }> = {
  'in-camp': { label: 'In Camp', tone: 'nominal', note: 'Explorer is sheltered at base camp.' },
  'on-raid': { label: 'On Raid', tone: 'caution', note: 'Explorer is on foot away from camp. Tracking cadence increased.' },
  'heatstroke-risk': {
    label: 'Heatstroke Risk',
    tone: 'critical',
    note: 'Physiological thresholds exceeded. Hydration and shade protocol required.',
  },
  'emergency-return': {
    label: 'Emergency Return',
    tone: 'critical',
    note: 'Return-to-camp protocol active. Rover on standby for extraction.',
  },
}

const states = Object.keys(stateConfig) as MissionState[]

export function ExplorerStatusBanner() {
  const { data } = useMissionStatus()
  const [override, setOverride] = useState<MissionState | null>(null)

  if (!data) return <PanelSkeleton className="h-72" />

  const status = data.data
  const state = override ?? status.state
  const cfg = stateConfig[state]
  const env = status.environment
  const isCritical = cfg.tone === 'critical'
  const readinessTone: Tone = status.readinessPct >= 75 ? 'caution' : 'critical'

  return (
    <section
      aria-labelledby="explorer-status-title"
      className={cn(
        'relative overflow-hidden rounded-xl border bg-card',
        isCritical ? 'border-destructive/50' : 'border-border',
      )}
    >
      <div className={cn('h-1 w-full', isCritical ? 'bg-destructive' : 'bg-primary')} aria-hidden />
      <div className="grid gap-6 p-5 md:p-6 lg:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Image
                src="/images/explorer-avatar.png"
                alt=""
                width={64}
                height={64}
                className="size-16 rounded-lg border border-border object-cover"
              />
              <div className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  Explorer status
                </span>
                <h1 id="explorer-status-title" className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                  {status.explorer}
                </h1>
                <span className="font-mono text-xs text-muted-foreground">
                  {status.location} · {status.coordinates}
                </span>
              </div>
            </div>
            <DataSourceBadge source={data.source} />
          </div>

          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Mission status</dt>
              <dd
                className={cn(
                  'text-xl font-bold tracking-[0.04em] md:text-2xl',
                  cfg.tone === 'critical' ? 'text-destructive' : cfg.tone === 'caution' ? 'text-primary' : 'text-foreground',
                )}
              >
                {cfg.label.toUpperCase()}
              </dd>
            </div>
            <div className="flex flex-col gap-1.5">
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Connection</dt>
              <dd>
                <StatusPill tone={status.connection === 'online' ? 'caution' : 'critical'}>{status.connection}</StatusPill>
              </dd>
            </div>
            <div className="flex flex-col gap-1.5">
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Last sync</dt>
              <dd className="font-mono text-base font-medium tabular text-foreground">{formatTime(status.lastSync)} UTC</dd>
            </div>
          </dl>

          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{cfg.note}</p>

          <div className="flex flex-col gap-2">
            <span id="state-switch-label" className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Preview mission state (demo)
            </span>
            <div role="radiogroup" aria-labelledby="state-switch-label" className="flex flex-wrap gap-1.5">
              {states.map((s) => {
                const active = s === state
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setOverride(s === status.state ? null : s)}
                    className={cn(
                      'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                      active
                        ? stateConfig[s].tone === 'critical'
                          ? 'border-destructive bg-destructive/15 text-destructive'
                          : 'border-primary bg-primary/15 text-primary'
                        : 'border-border text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {stateConfig[s].label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="flex flex-col items-center gap-2">
            <RadialGauge
              value={status.readinessPct}
              tone={readinessTone}
              size={128}
              label="Mission readiness"
              valueLabel={`${status.readinessPct}%`}
            />
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Readiness</span>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-2 sm:w-64">
            <EnvTile icon={Thermometer} label="Air / ground" value={`${env.airTempC}° / ${env.groundTempC}°C`} hot={env.airTempC >= 40} />
            <EnvTile icon={Droplets} label="Humidity" value={`${env.humidityPct}%`} />
            <EnvTile icon={Wind} label="Wind" value={`${env.windKmh} km/h ${env.windDirection}`} />
            <EnvTile icon={Sun} label="UV index" value={String(env.uvIndex)} hot={env.uvIndex >= 11} />
          </div>
        </div>
      </div>
    </section>
  )
}

function EnvTile({
  icon: Icon,
  label,
  value,
  hot,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  hot?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg bg-panel-raised p-3">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className={cn('size-3.5', hot && 'text-destructive')} />
        <span className="font-mono text-[10px] uppercase tracking-[0.14em]">{label}</span>
      </div>
      <span className={cn('font-mono text-sm font-semibold tabular', hot ? 'text-destructive' : 'text-foreground')}>
        {value}
      </span>
    </div>
  )
}
