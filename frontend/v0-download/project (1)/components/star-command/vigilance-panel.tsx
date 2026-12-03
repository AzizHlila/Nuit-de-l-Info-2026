'use client'

import { AlertTriangle, Clock, Footprints } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useVigilance } from '@/lib/star-command/hooks'
import { formatTime } from '@/lib/star-command/format'
import { Panel, PanelHeader, PanelSkeleton, RadialGauge, StatusPill, type Tone } from './primitives'

const vigilanceTone: Record<string, Tone> = { nominal: 'nominal', watch: 'caution', alert: 'critical' }

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { value: number; dataKey: string }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  const steps = payload.find((p) => p.dataKey === 'steps')?.value
  const hr = payload.find((p) => p.dataKey === 'heartRate')?.value
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 shadow-lg">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label} UTC</p>
      <p className="font-mono text-xs tabular text-foreground">
        <span className="text-primary">{steps}</span> steps
      </p>
      <p className="font-mono text-xs tabular text-foreground">
        <span className="text-muted-foreground">{hr}</span> bpm
      </p>
    </div>
  )
}

export function VigilancePanel() {
  const { data } = useVigilance()
  if (!data) return <PanelSkeleton className="h-[30rem]" />
  const v = data.data
  const stepsPct = Math.round((v.stepsToday / v.stepsGoal) * 100)

  return (
    <Panel aria-labelledby="vigilance-title">
      <PanelHeader
        id="vigilance-title"
        eyebrow="02 · Life tele-assistance"
        title="Vigilance & Life Tele-Assistance"
        source={data.source}
        actions={<StatusPill tone={vigilanceTone[v.status]}>{v.status}</StatusPill>}
      />
      <div className="flex flex-col gap-5 p-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col items-center gap-2 rounded-lg bg-panel-raised p-4">
            <RadialGauge
              value={v.stepsToday}
              max={v.stepsGoal}
              tone="caution"
              label="Steps toward daily goal"
              valueLabel={`${stepsPct}%`}
            />
            <div className="flex flex-col items-center">
              <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Footprints className="size-3.5 text-primary" />
                <span className="font-mono tabular">{v.stepsToday.toLocaleString('en-US')}</span>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                of {v.stepsGoal.toLocaleString('en-US')} steps
              </span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2 rounded-lg bg-panel-raised p-4">
            <RadialGauge
              value={v.responsivenessPct}
              tone={v.responsivenessPct >= 80 ? 'nominal' : 'critical'}
              label="Explorer responsiveness"
              valueLabel={`${v.responsivenessPct}%`}
            />
            <div className="flex flex-col items-center">
              <span className="text-sm font-medium text-foreground">Responsiveness</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Check-in reply rate
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Movement · hourly
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Activity <span className="text-foreground">{v.activityLevel}</span>
            </span>
          </div>
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={v.activity} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="stepsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="time"
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                  tickLine={false}
                  axisLine={false}
                  interval={1}
                />
                <YAxis
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: 3 }} />
                <Area type="monotone" dataKey="steps" stroke="var(--primary)" strokeWidth={2} fill="url(#stepsFill)" />
                <Area type="monotone" dataKey="heartRate" stroke="var(--muted-foreground)" strokeWidth={1} fill="none" strokeDasharray="3 3" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1 rounded-lg border border-border p-3">
            <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <Clock className="size-3" /> Last check-in
            </dt>
            <dd className="font-mono text-sm font-semibold tabular text-foreground">
              {formatTime(v.lastCheckIn)} UTC
              <span className="ml-1 text-xs font-normal text-muted-foreground">/ every {v.checkInIntervalMin} min</span>
            </dd>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-border p-3">
            <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Inactivity</dt>
            <dd className="font-mono text-sm font-semibold tabular text-primary">{v.inactivityMinutes} min idle</dd>
          </div>
        </dl>

        {v.fatigueWarning && (
          <div role="status" className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/10 p-3">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground">Fatigue / inactivity watch</span>
              <span className="text-sm leading-relaxed text-muted-foreground">{v.fatigueWarning}</span>
            </div>
          </div>
        )}
      </div>
    </Panel>
  )
}
