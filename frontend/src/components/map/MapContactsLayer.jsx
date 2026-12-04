import { Polyline } from 'react-leaflet'

// HQ and the medevac helicopter are hundreds of kilometres away, far outside the
// viewport. Drawing them as pins would push the map's fit-bounds out to the whole
// continent, so they are drawn as bearing lines from camp to the map edge and the
// inspector carries the numbers.
const LINE_LENGTH_RATIO = 1.15

export default function MapContactsLayer({ camp, contacts }) {
  if (!camp || !contacts?.length) return null

  const campPoint = [camp.lat, camp.lon]

  return (
    <>
      {contacts.map((contact) => {
        const [lat, lon] = contact.coords
        // Extend the line past the contact so a far-off contact still points in
        // the right direction instead of rendering as a dot on the map edge.
        const reachLat = camp.lat + (lat - camp.lat) * LINE_LENGTH_RATIO
        const reachLon = camp.lon + (lon - camp.lon) * LINE_LENGTH_RATIO
        return (
          <Polyline
            key={`contact-${contact.id}`}
            positions={[campPoint, [reachLat, reachLon]]}
            pathOptions={{
              className: `namib-contact-line namib-contact-line--${contact.tone}`,
              weight: 1.5,
              dashArray: '2 6',
              interactive: false,
            }}
          />
        )
      })}
    </>
  )
}
