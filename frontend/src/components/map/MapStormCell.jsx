import { Circle, Marker } from 'react-leaflet'
import { divIcon } from 'leaflet'

// The storm cell has a place and a heading, so it is drawn as a circle plus an
// arrow showing where it is travelling. The map shows it even when no alert has
// fired: the point is to see it *before* it reaches camp.
const arrowIcon = (headingDeg, active) =>
  divIcon({
    className: 'namib-storm-arrow-wrap',
    html: `<span class="namib-storm-arrow ${active ? 'is-active' : ''}" style="transform: rotate(${headingDeg}deg)">▲</span>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })

function etaLabel(etaCamp) {
  if (!etaCamp) return null
  const minutes = Math.max(0, Math.round((new Date(etaCamp).getTime() - Date.now()) / 60_000))
  if (minutes < 1) return 'arriving now'
  if (minutes < 60) return `ETA ${minutes} min`
  return `ETA ${(minutes / 60).toFixed(1)} h`
}

export default function MapStormCell({ storm }) {
  if (!storm) return null

  const center = [storm.center[0], storm.center[1]]

  return (
    <>
      <Circle
        center={center}
        radius={storm.radiusM}
        pathOptions={{
          className: `namib-storm${storm.active ? ' is-active' : ''}${storm.overhead ? ' is-overhead' : ''}`,
          weight: 2,
          fillOpacity: 0.16,
          interactive: false,
        }}
      />
      {storm.headingDeg !== null && (
        <Marker
          position={center}
          icon={arrowIcon(storm.headingDeg, storm.active)}
          interactive={false}
          keyboard={false}
          title={`Storm heading ${storm.headingDeg}°, ${etaLabel(storm.etaCamp) ?? 'no ETA'}`}
        />
      )}
    </>
  )
}

export { etaLabel }
