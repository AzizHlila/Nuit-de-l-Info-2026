import { cn } from '@/lib/utils'
import type { DataSource } from '@/lib/star-command/types'

export function Panel({
  className,
  children,
  ...props
}: React.ComponentProps<'section'>) {
  return (
    <section
      className={cn('flex flex-col rounded-xl border border-border bg-card text-card-foreground', className)}
      {...props}
    >
      {children}
    </section>
  )
}

export function PanelHeader({
  id,
  eyebrow,
  title,
  source,
  actions,
}: {
  id?: string
  eyebrow: string
  title: string
  source?: DataSource
  actions?: React.ReactNode
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</span>
        <h2 id={id} className="text-base font-semibold tracking-tight text-foreground text-balance">
          {title}
        </h2>
      </div>
      <div className="flex items-center gap-2">
        {actions}
        {source && <DataSourceBadge source={source} />}
      </div>
    </header>
  )
}

export function DataSourceBadge({ source }: { source: DataSource }) {
  const isSim = source === 'simulated'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em]',
        isSim ? 'border-dashed border-muted-foreground/40 text-muted-foreground' : 'border-primary/40 text-primary',
      )}
      title={isSim ? 'Demonstration data — not live telemetry' : 'Live data from connected backend'}
    >
      <span className={cn('size-1.5 rounded-full', isSim ? 'bg-muted-foreground' : 'bg-primary')} aria-hidden />
      {isSim ? 'Simulated' : 'Connected'}
    </span>
  )
}

export type Tone = 'nominal' | 'caution' | 'critical' | 'idle'

export const toneText: Record<Tone, string> = {
  nominal: 'text-foreground',
  caution: 'text-primary',
  critical: 'text-destructive',
  idle: 'text-muted-foreground',
}

export const toneBg: Record<Tone, string> = {
  nominal: 'bg-foreground',
  caution: 'bg-primary',
  critical: 'bg-destructive',
  idle: 'bg-muted-foreground',
}

export const toneStroke: Record<Tone, string> = {
  nominal: 'var(--foreground)',
  caution: 'var(--primary)',
  critical: 'var(--destructive)',
  idle: 'var(--muted-foreground)',
}

export function StatusPill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em]',
        toneText[tone],
      )}
    >
      <span className={cn('size-1.5 rounded-full', toneBg[tone])} aria-hidden />
      {children}
    </span>
  )
}

export function RadialGauge({
  value,
  max = 100,
  size = 112,
  stroke = 8,
  tone = 'caution',
  label,
  valueLabel,
}: {
  value: number
  max?: number
  size?: number
  stroke?: number
  tone?: Tone
  label: string
  valueLabel: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, value / max))
  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={toneStroke[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute font-mono text-lg font-semibold tabular text-foreground">{valueLabel}</span>
    </div>
  )
}

export function LevelBar({ value, tone }: { value: number; tone: Tone }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className={cn('h-full rounded-full', toneBg[tone])} style={{ width: `${value}%` }} />
    </div>
  )
}

export function PanelSkeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl border border-border bg-card', className)} aria-hidden />
}
