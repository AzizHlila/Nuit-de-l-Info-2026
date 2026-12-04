import Panel from './Panel.jsx'
import ProgressBar from './ProgressBar.jsx'
import StatusBadge from './StatusBadge.jsx'
import { ICONS } from '../../utils/icons.js'

export default function SystemStatusCard({ subsystem }) {
  const Icon = ICONS[subsystem.icon] ?? ICONS.Activity

  return (
    <Panel as="article" aria-labelledby={`${subsystem.label}-status`} className="flex flex-col gap-3 p-4">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon aria-hidden="true" className="size-5 shrink-0 text-muted" />
          <h3 id={`${subsystem.label}-status`} className="truncate text-lg font-semibold text-foreground">
            {subsystem.label}
          </h3>
        </div>
        <StatusBadge status={subsystem.status} />
      </header>
      <p className="font-mono text-3xl tabular-nums text-foreground">
        {subsystem.value}
        <span className="ml-1 text-lg text-muted">{subsystem.unit}</span>
      </p>
      <ProgressBar value={subsystem.value} label={`${subsystem.label}: ${subsystem.metric}`} status={subsystem.status} />
      <p className="text-base font-medium text-foreground">{subsystem.metric}</p>
      <p className="text-base leading-relaxed text-muted">{subsystem.detail}</p>
    </Panel>
  )
}
