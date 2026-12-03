import type { LogSeverity, ScenarioSeverity } from '@/lib/star-command/simulation-types'
import type { Tone } from '@/components/star-command/primitives'
import { cn } from '@/lib/utils'

export const scenarioTone: Record<ScenarioSeverity, Tone> = {
  nominal: 'nominal',
  elevated: 'caution',
  high: 'caution',
  critical: 'critical',
}

const severityLevel: Record<ScenarioSeverity, number> = { nominal: 1, elevated: 2, high: 3, critical: 4 }

export function SeverityMeter({ severity, className }: { severity: ScenarioSeverity; className?: string }) {
  const level = severityLevel[severity]
  const tone = scenarioTone[severity]
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <span
            key={n}
            className={cn(
              'w-1.5 rounded-sm',
              n <= level ? (tone === 'critical' ? 'bg-destructive' : tone === 'caution' ? 'bg-primary' : 'bg-foreground') : 'bg-muted',
            )}
            style={{ height: 4 + n * 3 }}
          />
        ))}
      </div>
      <span
        className={cn(
          'font-mono text-[10px] font-medium uppercase tracking-[0.16em]',
          tone === 'critical' ? 'text-destructive' : tone === 'caution' ? 'text-primary' : 'text-foreground',
        )}
      >
        <span className="sr-only">Severity: </span>
        {severity}
      </span>
    </div>
  )
}

export const logSeverityTone: Record<LogSeverity, Tone> = {
  info: 'idle',
  advisory: 'nominal',
  warning: 'caution',
  critical: 'critical',
}
