// x and y are percentages across the illustrative map, not geographic projections.
export const CAMP = {
  name: 'Camp Alpha',
  coords: '-24.7312, 15.3389',
  x: 50,
  y: 58,
  note: 'Habitat, rover dock and CH2019 base',
}

export const EXPLORER_POSITION = {
  coords: '-24.7249, 15.3512',
  x: 58,
  y: 49,
  distanceFromCampKm: 1.4,
  bearing: 'NE',
}

export const WAYPOINTS = [
  { id: 'wp-ridge', name: 'Ridge observation point', coords: '-24.7068, 15.3218', x: 24, y: 26, status: 'Clear', kind: 'waypoint' },
  { id: 'wp-cache', name: 'Water cache 2', coords: '-24.7354, 15.3442', x: 38, y: 70, status: 'Sealed', kind: 'cache' },
  { id: 'wp-dune', name: 'Dune crossing WP-2', coords: '-24.7196, 15.3550', x: 66, y: 40, status: 'Planned', kind: 'waypoint' },
  { id: 'heli', name: 'Helisurface H1', coords: '-24.7018, 15.3701', x: 80, y: 22, status: 'Clear · 40 m pad', kind: 'helisurface' },
]

// Simulated bounds of the illustrative map. The contact marker is placed from its percentage position within these bounds.
export const MAP_BOUNDS = { north: -24.6985, south: -24.7405, west: 15.314, east: 15.3815 }

// Simulated equipment positions. None of these coordinates are surveyed.
export const MAP_SITES = [
  { id: 'solar', name: 'Solar installation', coords: '-24.7286, 15.3318', kind: 'solar', detail: 'Simulated array, charging the rover dock' },
  { id: 'qrx16', name: 'QrX16', coords: '-24.7328, 15.3364', kind: 'equipment', detail: 'Simulated equipment node' },
  { id: 'ch2019', name: 'CH2019', coords: '-24.73, 15.3381', kind: 'equipment', detail: 'Simulated CH2019 battery base' },
]

// Planned route from camp to the helisurface, in map percentages.
export const ROUTE_POINTS = [
  [CAMP.x, CAMP.y],
  [EXPLORER_POSITION.x, EXPLORER_POSITION.y],
  [66, 40],
  [80, 22],
]

// Simulated restricted ground. Not surveyed; shown as a hazard overlay only.
export const RESTRICTED_AREAS = [
  { id: 'restricted-slope', kind: 'restricted', name: 'Restricted: unstable dune slope', coords: '-24.7170, 15.3300', radiusM: 220 },
]
