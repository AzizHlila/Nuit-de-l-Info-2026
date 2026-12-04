import { NavLink } from 'react-router'
import { useMission } from '../../context/MissionContext.jsx'
import { MISSION } from '../../data/mission.js'
import { ICONS } from '../../utils/icons.js'
import { cn } from '../../utils/cn.js'
import ProgressBar from '../common/ProgressBar.jsx'

const NAV_ITEMS = [
  { to: '/', label: 'Star Command', icon: 'Radar', end: true },
  { to: '/protocols', label: 'Mission Protocols', icon: 'ClipboardCheck' },
  { to: '/simulation', label: 'Simulation Lab', icon: 'FlaskConical' },
  { to: '/expedition', label: 'Expedition Hub', icon: 'Tent' },
]

export default function Sidebar({ open, onClose }) {
  const { state } = useMission()
  const progress = (state.missionDay / MISSION.durationDays) * 100
  const CloseIcon = ICONS.X

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-background/70 lg:hidden"
        />
      )}
      <aside
        id="site-navigation"
        aria-label="Primary"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col gap-8 overflow-y-auto border-r border-border bg-panel p-5 transition-transform duration-200',
          'lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-md border border-accent font-mono text-lg font-bold text-accent"
            >
              N
            </span>
            <div>
              <p className="text-lg font-semibold uppercase tracking-widest text-foreground">NAMIB</p>
              <p className="text-sm text-muted">Explorer co-pilot</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-muted hover:text-foreground lg:hidden"
          >
            <CloseIcon aria-hidden="true" className="size-5" />
            <span className="sr-only">Close navigation</span>
          </button>
        </div>

        <nav aria-label="Sections">
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = ICONS[item.icon]
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-base font-medium transition-colors',
                        isActive ? 'bg-card text-accent' : 'text-muted hover:bg-card hover:text-foreground',
                      )
                    }
                  >
                    <Icon aria-hidden="true" className="size-5 shrink-0" />
                    {item.label}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="mt-auto rounded-lg border border-border bg-card p-4">
          <p className="text-sm uppercase tracking-wide text-muted">Mission day</p>
          <p className="mt-1 font-mono text-xl tabular-nums text-foreground">
            {state.missionDay}
            <span className="text-muted"> / {MISSION.durationDays}</span>
          </p>
          <ProgressBar value={progress} label="Expedition progress" status="info" className="mt-3" />
        </div>
      </aside>
    </>
  )
}
