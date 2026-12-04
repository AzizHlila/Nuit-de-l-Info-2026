import { Circle, Polyline } from 'react-leaflet'

// Zones are circles (heat, storm, security, restricted); a moving alert also
// carries the path it travelled, drawn as a trail so the operator can read its
// direction instead of guessing from a single pin.
export default function MapHazards({ hazards }) {
  return (
    <>
      {hazards.zones.map((zone) => (
        <Circle
          key={zone.id}
          center={zone.center}
          radius={zone.radiusM}
          pathOptions={{
            className: `namib-zone namib-zone--${zone.kind}`,
            weight: 1.5,
            fillOpacity: 0.14,
            interactive: false,
          }}
        />
      ))}

      {hazards.tracks.map((track) => (
        <Polyline
          key={track.id}
          positions={track.points}
          pathOptions={{ className: `namib-zone--${track.kind}`, weight: 2, interactive: false }}
        />
      ))}
    </>
  )
}
