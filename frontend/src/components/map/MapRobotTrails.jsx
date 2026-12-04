import { Circle, Polyline } from 'react-leaflet'

// The live robot markers say where each machine is *now*; the trail says where it
// has been. The patrol drives a fixed ring around camp, so its radius is drawn
// too — otherwise a circling robot looks like it is wandering at random.
const PATROL_RADIUS_M = 400

export default function MapRobotTrails({ trails, camp, showPatrolRing = true }) {
  return (
    <>
      {showPatrolRing && camp && (
        <Circle
          center={[camp.lat, camp.lon]}
          radius={PATROL_RADIUS_M}
          pathOptions={{ className: 'namib-patrol-ring', weight: 1, dashArray: '6 8', fill: false, interactive: false }}
        />
      )}

      {(trails ?? []).map((trail) => (
        <Polyline
          key={`trail-${trail.id}`}
          positions={trail.points}
          pathOptions={{
            className: `namib-trail namib-trail--${trail.role === 'patrol' ? 'ch2019' : 'qrx16'}`,
            weight: 2,
            opacity: 0.6,
            interactive: false,
          }}
        />
      ))}
    </>
  )
}
