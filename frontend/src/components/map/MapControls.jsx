import {
  Compass,
  Flag,
  LocateFixed,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Route,
  Ruler,
  Satellite,
  TriangleAlert,
  Wrench,
} from 'lucide-react'
import { TRACK_STATUS } from '../../hooks/useExplorerTrack.js'
import { BASE_LAYERS } from './mapLayers.js'

const OVERLAY_OPTIONS = [
  { key: 'route', label: 'Route', Icon: Route },
  { key: 'waypoints', label: 'Waypoints', Icon: Flag },
  { key: 'equipment', label: 'Equipment', Icon: Wrench },
  { key: 'hazards', label: 'Storm & hazards', Icon: TriangleAlert },
  { key: 'trails', label: 'Robot trails', Icon: Satellite },
  { key: 'contacts', label: 'Radio contacts', Icon: Radio },
  { key: 'rings', label: 'Range rings', Icon: Ruler },
  { key: 'bearing', label: 'Bearing to camp', Icon: Compass },
]

const BUTTON_BASE =
  'inline-flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
const BUTTON_IDLE = 'border-border bg-panel text-muted hover:text-foreground'
const BUTTON_ACTIVE = 'border-accent bg-accent/10 text-accent'

const buttonClass = (active) => `${BUTTON_BASE} ${active ? BUTTON_ACTIVE : BUTTON_IDLE}`

export default function MapControls({ track, baseLayerId, onBaseLayerChange, overlays, onToggleOverlay, onRecenter }) {
  const inactive = track.status === TRACK_STATUS.INACTIVE
  const PlayIcon = track.isPlaying ? Pause : Play

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="group" aria-label="Explorer tracking" className="flex flex-wrap gap-2">
        <button type="button" onClick={track.togglePlaying} disabled={inactive} className={buttonClass(track.isPlaying)}>
          <PlayIcon aria-hidden="true" size={16} />
          {track.isPlaying ? 'Stop following' : 'Follow explorer'}
        </button>
        <button type="button" onClick={track.reset} className={buttonClass(false)}>
          <RotateCcw aria-hidden="true" size={16} />
          Reset position
        </button>
        <button type="button" onClick={onRecenter} className={buttonClass(false)}>
          <LocateFixed aria-hidden="true" size={16} />
          Return to explorer
        </button>
      </div>

      <div role="group" aria-label="Map layer" className="flex flex-wrap gap-2">
        {BASE_LAYERS.map((layer) => (
          <button
            key={layer.id}
            type="button"
            aria-pressed={layer.id === baseLayerId}
            onClick={() => onBaseLayerChange(layer.id)}
            className={buttonClass(layer.id === baseLayerId)}
          >
            {layer.label}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Map overlays" className="flex flex-wrap gap-2">
        {OVERLAY_OPTIONS.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={overlays[key]}
            onClick={() => onToggleOverlay(key)}
            className={buttonClass(overlays[key])}
          >
            <Icon aria-hidden="true" size={16} />
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
