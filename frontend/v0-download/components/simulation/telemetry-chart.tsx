'use client'

import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatTime } from '@/lib/star-command/format'
import type { TelemetryMetric, TelemetryPoint } from '@/lib/star-command/simulation-types'
import { cn } from '@/lib/utils'
import type { Tone } from '@/components/star-command/primitives'

export interface Thresholds {
  caution: number
  critical: number
  direction?: 'above' | 'below'
}

export function toneFor(value: number, t?: Thresholds): Tone {
  if (!t) return 'nominal'
  const below = t.direction === 'below'
  if (below ? value <= t.critical : value >= t.critical) return 'critical'
  if (below ? value <= t.caution : value >= t.caution) return 'caution'
  return 'nominal'
}

const tick = { fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'var(--font-mono)' }

export function TelemetryChart({
  title,
  sensor,
  icon: Icon,
  unit,
  metric,
  data,
  digits = 0,
  thresholds,
  domain,
  footer,
}: {
  title: string
  sensor: string
  icon: React.ComponentType<{ className?: string }>
  unit: string
  metric: TelemetryMetric
  data: TelemetryPoint[]
  digits?: number
  thresholds?: Thresholds
  domain?: [number | 'auto', number | 'auto']
  footer?: React.ReactNode
}) {
  const current = data[data.length - 1][metric]
  const hourAgo = data[Math.max(0, data.length - 7)][metric]
  const delta = current - hourAgo
  const tone = toneFor(current, thresholds)
  const stroke = tone === 'critical' ? 'var(--destructive)' : 'var(--primary)'
  const gradientId = `fill-${metric}`
  const DeltaIcon = Math.abs(delta) < 10 ** -digits ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight
  const reference = thresholds?.critical

  return (
    <article
      className={cn(
        'flex flex-col gap-4 rounded-lg border bg-background/40 p-4 transition-colors',
        tone === 'critical' ? 'border-destructive/50' : 'border-border',
      )}
      aria-label={`${title}: ${current.toFixed(digits)} ${unit}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              'flex size-8 items-center justify-center rounded-md',
              tone === 'critical' ? 'bg-destructive/15 text-destructive' : 'bg-panel-raised text-primary',
            )}
            aria-hidden
          >
            <Icon className="size-4" />
          </span>
          <div className="flex flex-col">
            <h3 className="text-sm font-medium text-foreground">{title}</h3>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{sensor}</span>
          </div>
        </div>
        <div className="flex flex-col items-end">
          <span
            className={cn(
              'font-mono text-2xl font-semibold tabular leading-none',
              tone === 'critical' ? 'text-destructive' : tone === 'caution' ? 'text-primary' : 'text-foreground',
            )}
          >
            {current.toFixed(digits)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span>
          </span>
          <span className="mt-1 flex items-center gap-0.5 font-mono text-[10px] tabular text-muted-foreground">
            <DeltaIcon className="size-3" aria-hidden />
            {delta >= 0 ? '+' : ''}
            {delta.toFixed(digits)} / 1 h
          </span>
        </div>
      </header>

      <div className="h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity={0.28} />
                <stop offset="100%" stopColor={stroke} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="time"
              tickFormatter={(v: string) => formatTime(v)}
              tick={tick}
              tickLine={false}
              axisLine={false}
              minTickGap={36}
            />
            <YAxis
              tick={tick}
              tickLine={false}
              axisLine={false}
              width={34}
              domain={domain ?? ['auto', 'auto']}
              allowDecimals={digits > 0}
            />
            {reference != null && (
              <ReferenceLine
                y={reference}
                stroke="var(--destructive)"
                strokeDasharray="4 4"
                strokeOpacity={0.7}
                ifOverflow="extendDomain"
              />
            )}
            <Tooltip
              cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                const value = Number(payload[0].value)
                return (
                  <div className="rounded-md border border-border bg-popover px-3 py-2 shadow-lg">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      {formatTime(String(label))} UTC
                    </p>
                    <p className="font-mono text-xs tabular text-foreground">
                      <span className="text-primary">{value.toFixed(digits)}</span> {unit}
                    </p>
                  </div>
                )
              }}
            />
            <Area
              type="monotone"
              dataKey={metric}
              stroke={stroke}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={false}
              activeDot={{ r: 3, fill: stroke, stroke: 'var(--card)' }}
              animationDuration={600}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {footer}
    </article>
  )
}
