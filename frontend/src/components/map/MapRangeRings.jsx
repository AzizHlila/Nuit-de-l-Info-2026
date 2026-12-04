import { Circle, Marker } from 'react-leaflet'
import { divIcon } from 'leaflet'

// Concentric rings around camp, so distance from camp is readable at a glance
// instead of only in the overlay text.
const labelIcon = (text) =>
  divIcon({
    className: 'namib-ring-label',
    html: `<span>${text}</span>`,
    iconSize: [1, 1],
    iconAnchor: [-4, 8],
  })

const ringLabel = (radiusM) => (radiusM >= 1000 ? `${radiusM / 1000} km` : `${radiusM} m`)

// Nudge each label to the ring's northern edge so they do not stack on the camp
// marker. One degree of latitude is ~111.32 km.
const northPoint = ([lat, lon], radiusM) => [lat + radiusM / 111_320, lon]

export default function MapRangeRings({ camp, rings }) {
  if (!camp || !rings?.length) return null

  const center = [camp.lat, camp.lon]

  return (
    <>
      {rings.map((ring) => (
        <Circle
          key={ring.radius_m}
          center={center}
          radius={ring.radius_m}
          pathOptions={{ className: 'namib-ring', weight: 1, fill: false, interactive: false }}
        />
      ))}
      {rings.map((ring) => (
        <Marker
          key={`ring-label-${ring.radius_m}`}
          position={northPoint(center, ring.radius_m)}
          icon={labelIcon(ringLabel(ring.radius_m))}
          interactive={false}
          keyboard={false}
        />
      ))}
    </>
  )
}
