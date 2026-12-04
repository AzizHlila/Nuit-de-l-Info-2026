import { ICONS } from '../../utils/icons.js'
import { STATUS_STYLES } from '../../utils/status.js'
import { cn } from '../../utils/cn.js'

export default function ScenarioButton({ scenario, active, onTrigger }) {
  const Icon = ICONS[scenario.icon] ?? ICONS.Activity
  const style = STATUS_STYLES[scenario.tone] ?? STATUS_STYLES.nominal

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onTrigger(scenario.id)}
      className={cn(
        'flex h-full flex-col gap-2 rounded-xl border bg-card p-4 text-left transition-colors hover:border-accent/60',
        active ? 'border-accent' : 'border-border',
      )}
    >
      <span className="flex items-center gap-2">
        <Icon aria-hidden="true" className={cn('size-5 shrink-0', style.text)} />
        <span className="text-lg font-semibold text-foreground">{scenario.label}</span>
      </span>
      <span className="text-base leading-relaxed text-muted">{scenario.summary}</span>
      {active && <span className="mt-auto font-mono text-sm uppercase tracking-wide text-accent">Active scenario</span>}
    </button>
  )
}
