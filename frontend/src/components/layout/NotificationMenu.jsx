import { useEffect, useId, useRef, useState } from 'react'
import { useMission } from '../../context/MissionContext.jsx'
import { ICONS } from '../../utils/icons.js'
import { formatClock } from '../../utils/format.js'
import { sortAlerts } from '../../utils/missionSummary.js'
import { cn } from '../../utils/cn.js'
import StatusBadge from '../common/StatusBadge.jsx'

function NotificationItem({ alert, onAcknowledge }) {
  const acknowledged = alert.status === 'acknowledged'

  return (
    <li className={cn('flex flex-col gap-2 px-4 py-3', acknowledged && 'opacity-75')}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-medium text-foreground">{alert.title}</p>
        <StatusBadge status={alert.severity} label={acknowledged ? 'Acknowledged' : undefined} />
      </div>
      <p className="text-sm text-muted">{alert.description}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-sm uppercase tracking-wide text-muted">
          {alert.source} · <time dateTime={alert.timestamp}>{formatClock(alert.timestamp)}</time>
        </p>
        {!acknowledged && (
          <button
            type="button"
            onClick={() => onAcknowledge(alert.id)}
            className="rounded-md border border-accent px-3 py-1 text-sm font-medium text-accent transition-colors hover:bg-accent hover:text-background"
          >
            Acknowledge
          </button>
        )}
      </div>
    </li>
  )
}

export default function NotificationMenu({ openAlertCount }) {
  const { state, acknowledgeAlert } = useMission()
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const panelId = useId()
  const titleId = `${panelId}-title`
  const notifications = sortAlerts(state.alerts.filter((alert) => alert.status !== 'resolved'))

  useEffect(() => {
    if (!open) return undefined

    function closeOnPointerDownOutside(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }

    function closeOnEscape(event) {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }

    document.addEventListener('pointerdown', closeOnPointerDownOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnPointerDownOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-controls={panelId}
        className="relative rounded-md border border-border p-2 text-foreground hover:bg-card"
      >
        <ICONS.Bell aria-hidden="true" className="size-5" />
        <span className="sr-only">Notifications, {openAlertCount} open alerts</span>
        {openAlertCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-critical font-mono text-sm font-bold text-background"
          >
            {openAlertCount}
          </span>
        )}
      </button>

      {open && (
        <section
          id={panelId}
          aria-labelledby={titleId}
          className="absolute top-full right-0 z-30 mt-2 flex max-h-[min(70vh,32rem)] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-border bg-panel shadow-lg"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 id={titleId} className="font-semibold text-foreground">
              Notifications
            </h2>
            <p className="font-mono text-sm text-muted">{openAlertCount} open</p>
          </div>

          {notifications.length > 0 ? (
            <ul className="divide-y divide-border overflow-y-auto">
              {notifications.map((alert) => (
                <NotificationItem key={alert.id} alert={alert} onAcknowledge={acknowledgeAlert} />
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-center text-base text-muted">No notifications.</p>
          )}
        </section>
      )}
    </div>
  )
}
