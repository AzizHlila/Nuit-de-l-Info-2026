import StatusBadge from './StatusBadge.jsx'
import Tag from './Tag.jsx'
import { ICONS } from '../../utils/icons.js'
import { formatClock } from '../../utils/format.js'
import { ESCALATION_LABELS } from '../../utils/status.js'
import { STATUS_STYLES } from '../../utils/status.js'
import { cn } from '../../utils/cn.js'

const SEVERITY_ICONS = {
  critical: 'Siren',
  warning: 'CircleAlert',
  info: 'Bell',
}

export default function AlertCard({ alert, onAcknowledge }) {
  const Icon = ICONS[SEVERITY_ICONS[alert.severity]] ?? ICONS.Bell
  const style = STATUS_STYLES[alert.severity] ?? STATUS_STYLES.info
  const acknowledged = alert.status === 'acknowledged'
  const titleId = `alert-${alert.id}-title`

  return (
    <article
      aria-labelledby={titleId}
      className={cn('flex flex-col gap-3 rounded-lg border bg-panel p-4', style.border, acknowledged && 'opacity-75')}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Icon aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', style.text)} />
          <div className="min-w-0">
            <h3 id={titleId} className="font-semibold text-foreground">
              {alert.title}
            </h3>
            <p className="font-mono text-sm uppercase tracking-wide text-muted">
              {alert.source} · <time dateTime={alert.timestamp}>{formatClock(alert.timestamp)}</time>
            </p>
          </div>
        </div>
        <StatusBadge status={alert.severity} label={acknowledged ? 'Acknowledged' : undefined} />
      </div>

      <p className="text-base leading-relaxed text-muted">{alert.description}</p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tag>{ESCALATION_LABELS[alert.escalation] ?? ESCALATION_LABELS.none}</Tag>
        <button
          type="button"
          onClick={() => onAcknowledge(alert.id)}
          disabled={acknowledged}
          className="rounded-md border border-accent px-3 py-1.5 text-base font-medium text-accent transition-colors hover:bg-accent hover:text-background disabled:cursor-not-allowed disabled:border-border disabled:text-muted disabled:hover:bg-transparent"
        >
          {acknowledged ? 'Acknowledged' : 'Acknowledge'}
        </button>
      </div>
    </article>
  )
}
