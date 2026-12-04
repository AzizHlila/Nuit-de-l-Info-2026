import Panel from '../../components/common/Panel.jsx'
import ProgressBar from '../../components/common/ProgressBar.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { MOVEMENT_THRESHOLD } from '../../data/mission.js'
import { CAMP, WAYPOINTS } from '../../data/location.js'
import { useExplorerTrack } from '../../hooks/useExplorerTrack.js'
import { formatLatLng } from '../../utils/geo.js'
import { formatDateTime } from '../../utils/format.js'
import ExpeditionMap from './ExpeditionMap.jsx'

const EXPLORER_BADGE = { MOVING: 'nominal', STOPPED: 'info', INACTIVE: 'warning' }

// Mock mode reacts the instant a scenario sets the targets; live mode has no
// targets, so it reads what the engine last reported through the vitals frame.
function isInactive(state, live) {
  const movement = live ? state.vitals.movement : state.targets.movement
  return movement < MOVEMENT_THRESHOLD
}

// The API route wins when it is there; the rehearsal waypoints are the fallback
// so the panel is never empty before the first /map poll lands.
function waypointRows(route) {
  if (!route?.waypoints?.length) {
    return WAYPOINTS.map((waypoint) => ({
      id: waypoint.id,
      name: waypoint.name,
      coords: waypoint.coords,
      status: waypoint.status,
    }))
  }
  return route.waypoints.map((waypoint) => ({
    id: waypoint.id,
    name: waypoint.name,
    coords: formatLatLng([waypoint.lat, waypoint.lon]),
    status: waypoint.reached ? 'Reached' : 'Pending',
    reachedAt: waypoint.reachedAt,
  }))
}

export default function MissionLocation() {
  const { state, feedMode } = useMission()
  const { detection, explorerRoute, explorerPosition } = state
  const live = feedMode === FEED_MODE.LIVE
  const track = useExplorerTrack({ inactive: isInactive(state, live) })
  const waypoints = waypointRows(explorerRoute)

  return (
    <section aria-labelledby="location-heading">
      <SectionHeader
        id="location-heading"
        eyebrow="Position"
        title="Mission location"
        description="Live GPS and planned route from the simulation engine, drawn on an illustrative basemap. Not for navigation."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ExpeditionMap track={track} />

        <Panel className="flex flex-col gap-5">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Explorer</h3>
            <p className="mt-1 font-mono text-base text-muted">{formatLatLng(track.position)}</p>
            <p className="mt-1 text-base text-muted">
              {(track.distanceFromCampM / 1000).toFixed(2)} km from {CAMP.name}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusBadge status={EXPLORER_BADGE[track.status]} label={track.status} />
              {explorerPosition?.fix && (
                <StatusBadge status="info" label={`${explorerPosition.satellites ?? '—'} sats`} />
              )}
              {explorerPosition?.onRoute === false && <StatusBadge status="warning" label="Off route" />}
            </div>
          </div>

          {explorerRoute && (
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-semibold text-foreground">{explorerRoute.name ?? 'Planned route'}</h3>
                <span className="font-mono text-base tabular-nums text-muted">
                  {explorerRoute.progressPercent}%
                </span>
              </div>
              <ProgressBar
                value={explorerRoute.progressPercent}
                label="Route progress"
                status={explorerRoute.status === 'completed' ? 'nominal' : 'info'}
                className="mt-2"
              />
              <p className="mt-2 text-base text-muted">
                {(explorerRoute.completedDistanceM / 1000).toFixed(2)} of{' '}
                {(explorerRoute.totalDistanceM / 1000).toFixed(2)} km
              </p>
            </div>
          )}

          <div>
            <h3 className="text-lg font-semibold text-foreground">Waypoints</h3>
            <ul className="mt-2 divide-y divide-border">
              {waypoints.map((waypoint) => (
                <li key={waypoint.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="text-base font-medium text-foreground">{waypoint.name}</p>
                    <p className="font-mono text-sm text-muted">{waypoint.coords}</p>
                    {waypoint.reachedAt && (
                      <p className="text-sm text-muted">Reached {formatDateTime(waypoint.reachedAt)}</p>
                    )}
                  </div>
                  <StatusBadge status={waypoint.status === 'Reached' ? 'nominal' : 'info'} label={waypoint.status} />
                </li>
              ))}
            </ul>
          </div>

          {detection && (
            <div className="rounded-lg border border-critical/40 bg-critical/10 p-4">
              <h3 className="font-semibold text-critical">Contact detected</h3>
              <p className="mt-1 text-base text-foreground">
                Sector {detection.sector} · {detection.distanceM} m from habitat
              </p>
            </div>
          )}

          {(state.mapContacts?.length ?? 0) > 0 && (
            <div className="rounded-lg border border-warning/40 bg-warning/10 p-4">
              <h3 className="font-semibold text-warning">
                {state.mapContacts.length} positioned alert{state.mapContacts.length > 1 ? 's' : ''}
              </h3>
              <ul className="mt-2 flex flex-col gap-1 text-base text-foreground">
                {state.mapContacts.slice(0, 4).map((contact) => (
                  <li key={contact.id}>{contact.name}</li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>
    </section>
  )
}
