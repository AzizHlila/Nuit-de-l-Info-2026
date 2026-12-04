import Panel from '../common/Panel.jsx'
import StatusBadge from '../common/StatusBadge.jsx'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { formatLatLng } from '../../utils/geo.js'
import MapRescueControl from './MapRescueControl.jsx'

const GROUP_LABEL = {
  equipment: 'Equipment',
  kit: 'Explorer kit',
  waypoint: 'Waypoint',
  explorer: 'Explorer',
  contact: 'Security alert',
}

const BADGE_STATUS = { ok: 'nominal', info: 'info', warning: 'warning', critical: 'critical' }

function formatClock(iso) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export default function MapInspector({ feature }) {
  const { feedMode } = useMission()
  // Only the transport mule carries the explorer back (the patrol robot has no
  // cargo bay), and only live data can be acted on: mock mode has no robot record
  // to order a rescue through.
  const canRescue = feedMode === FEED_MODE.LIVE && feature?.kind === 'qrx16'

  if (!feature) {
    return (
      <Panel className="text-base text-muted">
        <p>Select a marker on the map to see its details.</p>
      </Panel>
    )
  }

  return (
    <section aria-label="Selected map item">
      <Panel className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-sm uppercase tracking-wider text-accent">
              {feedMode === FEED_MODE.LIVE ? 'Live' : 'Simulated'} · {GROUP_LABEL[feature.group]}
            </p>
            <h3 className="mt-1 text-lg font-semibold text-foreground">{feature.name}</h3>
          </div>
          <StatusBadge status={BADGE_STATUS[feature.tone] ?? 'info'} label={feature.statusLabel} />
        </div>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-base sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">Coordinates</dt>
            <dd className="font-mono text-foreground">{formatLatLng(feature.coords)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Last update</dt>
            <dd className="font-mono text-foreground">
              {feature.lastUpdate ? formatClock(feature.lastUpdate) : 'Static'}
            </dd>
          </div>
          {feature.battery !== null && (
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted">Battery</dt>
              <dd className="mt-1 flex items-center gap-3 font-mono text-foreground">
                <span className="w-12 shrink-0">{feature.battery}%</span>
                <span
                  role="meter"
                  aria-label={`${feature.name} battery`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={feature.battery}
                  className="h-2 w-full overflow-hidden rounded-full bg-border"
                >
                  <span
                    className={`block h-full rounded-full ${feature.battery <= 20 ? 'bg-critical' : 'bg-safe'}`}
                    style={{ width: `${feature.battery}%` }}
                  />
                </span>
              </dd>
            </div>
          )}
          {feature.telemetry.map((row) => (
            <div key={row.label}>
              <dt className="text-sm text-muted">{row.label}</dt>
              <dd className="text-foreground">{row.value}</dd>
            </div>
          ))}
        </dl>

        <p className="text-sm text-muted">{feature.note}</p>
        {canRescue && <MapRescueControl robotId="dev-robot-01" />}
      </Panel>
    </section>
  )
}
