import Panel from './Panel.jsx'
import StatusBadge from './StatusBadge.jsx'
import { ICONS } from '../../utils/icons.js'
import { STATUS_STYLES } from '../../utils/status.js'
import { cn } from '../../utils/cn.js'

export default function MetricCard({ label, value, unit, icon, status = 'nominal', detail, dimmed = false, children }) {
  const Icon = icon ? ICONS[icon] : null

  return (
    <Panel className={cn('flex flex-col gap-3 p-4', dimmed && 'opacity-60')}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-base font-medium uppercase tracking-wide text-muted">{label}</p>
        {Icon && <Icon aria-hidden="true" className={cn('size-5 shrink-0', STATUS_STYLES[status]?.text)} />}
      </div>
      <p className="font-mono text-3xl font-medium tabular-nums text-foreground">
        {value}
        {unit && <span className="ml-1 text-lg text-muted">{unit}</span>}
      </p>
      {children}
      <div className="mt-auto flex flex-wrap items-center gap-2 text-base text-muted">
        <StatusBadge status={status} />
        {detail && <span>{detail}</span>}
      </div>
    </Panel>
  )
}
