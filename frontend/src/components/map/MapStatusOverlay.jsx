import { CAMP } from '../../data/location.js'
import { formatLatLng } from '../../utils/geo.js'
import { etaLabel } from './MapStormCell.jsx'

const STATUS_TEXT_CLASS = { MOVING: 'text-safe', STOPPED: 'text-info', INACTIVE: 'text-warning' }

export default function MapStatusOverlay({ track, detection, live = false, contactCount = 0, storm = null }) {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-[1000] max-w-[calc(100%-1.5rem)] rounded-lg border border-border bg-panel/90 px-3 py-2 font-mono text-sm text-foreground shadow-lg">
      <p className={live ? 'text-safe' : 'text-accent'}>{live ? 'LIVE TELEMETRY' : 'SIMULATED TELEMETRY'}</p>
      <p>GPS {formatLatLng(track.position)}</p>
      <p className="text-muted">
        {(track.distanceFromCampM / 1000).toFixed(2)} km from {CAMP.name}
      </p>
      <p className={STATUS_TEXT_CLASS[track.status]}>Explorer {track.status}</p>

      {storm?.active && (
        <p className={storm.overhead ? 'text-critical' : 'text-warning'}>
          Storm {storm.overhead ? 'overhead' : `${((storm.distanceToCampM ?? 0) / 1000).toFixed(1)} km`}
          {storm.etaCamp ? ` · ${etaLabel(storm.etaCamp)}` : ''}
        </p>
      )}

      {live && contactCount > 0 && <p className="text-warning">{contactCount} positioned alert(s)</p>}
      {!live && detection && (
        <p className="text-critical">
          Contact {detection.sector} · {detection.distanceM} m
        </p>
      )}
    </div>
  )
}
