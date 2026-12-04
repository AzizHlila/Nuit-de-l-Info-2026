import { Polyline } from 'react-leaflet'

// Dashed line from the explorer back to camp, with the live distance and bearing
// written on it. During a return discussion this is the number people ask for.
export default function MapBearingLines({ explorer, camp }) {
  if (!explorer || !camp) return null

  return (
    <Polyline
      positions={[
        [explorer[0], explorer[1]],
        [camp.lat, camp.lon],
      ]}
      pathOptions={{ className: 'namib-bearing-line', weight: 1.5, dashArray: '3 5', interactive: false }}
    />
  )
}
