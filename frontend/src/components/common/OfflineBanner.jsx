import { useMission } from '../../context/MissionContext.jsx'
import { CONNECTION_MODE, CONNECTION_STATUS, resolveConnection } from '../../utils/connection.js'
import { formatClock } from '../../utils/format.js'
import { ICONS } from '../../utils/icons.js'
import { cn } from '../../utils/cn.js'

export default function OfflineBanner() {
  const { state, setConnectionMode } = useMission()
  const connection = resolveConnection(state)
  if (connection === CONNECTION_STATUS.ONLINE) return null

  const simulated = connection === CONNECTION_STATUS.SIMULATED_OFFLINE
  const cachedAt = formatClock(state.lastSync, { seconds: true })

  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center gap-3 border-b px-4 py-3 text-base text-foreground sm:px-6 lg:px-8',
        simulated ? 'border-warning/40 bg-warning/10' : 'border-critical/40 bg-critical/10',
      )}
    >
      <ICONS.WifiOff aria-hidden="true" className={cn('size-5 shrink-0', simulated ? 'text-warning' : 'text-critical')} />
      <p className="min-w-0 flex-1">
        {simulated ? (
          <>
            <span className="font-semibold">Simulated offline.</span> Live telemetry is paused for demonstration and live
            backend sync is off. Showing cached values from {cachedAt}.
          </>
        ) : (
          <>
            <span className="font-semibold">Browser connection lost.</span> Live telemetry and backend sync are
            unavailable. Showing cached values from {cachedAt}.
          </>
        )}
      </p>
      {simulated && (
        <button
          type="button"
          onClick={() => setConnectionMode(CONNECTION_MODE.AUTO)}
          className="rounded-md border border-warning/40 px-3 py-1.5 text-sm font-medium text-warning transition-colors hover:bg-warning/10"
        >
          Return to automatic
        </button>
      )}
    </div>
  )
}
