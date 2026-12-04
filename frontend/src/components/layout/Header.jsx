import { useMission } from '../../context/MissionContext.jsx'
import { useMissionSummary } from '../../hooks/useMissionSummary.js'
import { useNow } from '../../hooks/useNow.js'
import { MISSION } from '../../data/mission.js'
import { ICONS } from '../../utils/icons.js'
import { formatClock } from '../../utils/format.js'
import { cn } from '../../utils/cn.js'
import { CONNECTION_MODE, CONNECTION_STATUS, resolveConnection } from '../../utils/connection.js'
import StatusBadge from '../common/StatusBadge.jsx'
import NotificationMenu from './NotificationMenu.jsx'

const CONNECTION_CONTROL = {
  [CONNECTION_STATUS.ONLINE]: {
    label: 'Link online',
    hint: 'Activate to simulate offline mode',
    nextMode: CONNECTION_MODE.SIMULATED_OFFLINE,
    className: 'border-safe/40 text-safe hover:bg-safe/10',
  },
  [CONNECTION_STATUS.SIMULATED_OFFLINE]: {
    label: 'Simulated offline',
    hint: 'Activate to return to automatic connection',
    nextMode: CONNECTION_MODE.AUTO,
    className: 'border-warning/40 text-warning hover:bg-warning/10',
  },
  [CONNECTION_STATUS.LOST]: {
    label: 'Link offline',
    hint: 'Activate to simulate offline mode',
    nextMode: CONNECTION_MODE.SIMULATED_OFFLINE,
    className: 'border-critical/40 text-critical hover:bg-critical/10',
  },
}

// Where the numbers on screen come from. `live` means the FastAPI backend is
// answering; `mock` means its URL was unreachable and the local simulation is
// running instead. Shown next to the link state so nobody mistakes one for the other.
const FEED_BADGE = {
  live: { label: 'API live', className: 'border-safe/40 text-safe' },
  mock: { label: 'Local simulation', className: 'border-warning/40 text-warning' },
  probing: { label: 'Connecting', className: 'border-border text-muted' },
}

export default function Header({ menuOpen, onToggleMenu }) {
  const { state, feedMode, setConnectionMode } = useMission()
  const now = useNow(1000)
  const summary = useMissionSummary(now)
  const connection = resolveConnection(state)
  const control = CONNECTION_CONTROL[connection]
  const MenuIcon = menuOpen ? ICONS.X : ICONS.Menu
  const LinkIcon = connection === CONNECTION_STATUS.ONLINE ? ICONS.Wifi : ICONS.WifiOff
  const feedBadge = FEED_BADGE[feedMode] ?? FEED_BADGE.probing

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-panel/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onToggleMenu}
          aria-expanded={menuOpen}
          aria-controls="site-navigation"
          className="rounded-md border border-border p-2 text-foreground hover:bg-card lg:hidden"
        >
          <MenuIcon aria-hidden="true" className="size-5" />
          <span className="sr-only">{menuOpen ? 'Close navigation' : 'Open navigation'}</span>
        </button>

        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <p className="font-mono text-base font-medium tracking-wider text-foreground">{MISSION.id}</p>
          <StatusBadge status={summary.alertness.status} label={`Explorer: ${summary.alertness.label}`} />
          <span
            className={cn('rounded-md border px-2 py-0.5 text-sm font-medium', feedBadge.className)}
            title="Data source for the readings on this page"
          >
            {feedBadge.label}
          </span>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => setConnectionMode(control.nextMode)}
            title={control.hint}
            className={cn(
              'inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors',
              control.className,
            )}
          >
            <LinkIcon aria-hidden="true" className="size-4" />
            {control.label}
            <span className="sr-only">. {control.hint}</span>
          </button>

          <p className="hidden text-sm text-muted md:block">
            Last sync{' '}
            <time dateTime={state.lastSync} className="font-mono tabular-nums text-foreground">
              {formatClock(state.lastSync, { seconds: true })}
            </time>
          </p>

          <time dateTime={now.toISOString()} className="font-mono text-base tabular-nums text-foreground">
            {formatClock(now, { seconds: true })}
          </time>

          <NotificationMenu openAlertCount={summary.openAlertCount} />
        </div>
      </div>
    </header>
  )
}
