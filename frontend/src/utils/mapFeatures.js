import { CAMP, MAP_SITES, RESTRICTED_AREAS, WAYPOINTS } from '../data/location.js'
import { parseCoords, percentToLatLng } from './geo.js'

// Two sources for the same shapes:
//
//   live -> state.mapFeatures / state.mapZones, built by `toMapModel` from GET /map
//   mock -> the local simulation below, used when the backend is unreachable
//
// Both produce the feature shape the marker, inspector and legend components
// already understand, so the map page never learns which mode it is in.

export const HEAT_CONDITION = 'Heat haze'
export const STORM_CONDITION = 'Sandstorm'

const CAMP_POSITION = parseCoords(CAMP.coords)
const SITE_BY_ID = Object.fromEntries(MAP_SITES.map((site) => [site.id, site]))
const WAYPOINT_BY_ID = Object.fromEntries(WAYPOINTS.map((waypoint) => [waypoint.id, waypoint]))

const SUBSYSTEM_TONE = { nominal: 'ok', warning: 'warning', critical: 'critical' }
const SUBSYSTEM_LABEL = { nominal: 'Nominal', warning: 'Warning', critical: 'Critical' }
const WAYPOINT_TONE = { Clear: 'ok', Sealed: 'ok', Planned: 'info' }
const TRACK_TONE = { MOVING: 'ok', STOPPED: 'info', INACTIVE: 'warning' }

const subsystemStatus = (subsystem) => ({
  tone: SUBSYSTEM_TONE[subsystem.status],
  statusLabel: SUBSYSTEM_LABEL[subsystem.status],
})

const subsystemRows = (subsystem) => [
  { label: subsystem.metric, value: `${subsystem.value}${subsystem.unit}` },
  { label: 'Detail', value: subsystem.detail },
]

// Health drives the explorer marker's colour: it is the thing HQ watches, while
// movement state is already obvious from the marker moving and from the overlay.
const HEALTH_TONE = { nominal: 'ok', elevated: 'warning', critical: 'critical' }
const HEALTH_LABEL = { nominal: 'Nominal', elevated: 'Elevated', critical: 'Critical' }

// The explorer marker is always built here rather than taken from `/map`: the pin
// carries the position, but health level and movement state are what the marker
// should encode.
function explorerFeature(track, state) {
  const telemetry = [
    { label: 'Distance from camp', value: `${(track.distanceFromCampM / 1000).toFixed(2)} km` },
    { label: 'Movement', value: track.status },
  ]
  const fix = state.explorerPosition
  if (fix?.fix) telemetry.push({ label: 'GPS fix', value: `${fix.fix} · ${fix.satellites ?? '—'} sats` })
  if (fix?.heading !== null && fix?.heading !== undefined) {
    telemetry.push({ label: 'Heading', value: `${fix.heading}°` })
  }
  if (state.explorerRoute) {
    telemetry.push({ label: 'Route progress', value: `${state.explorerRoute.progressPercent}%` })
  }

  const health = state.vitals?.level ?? 'nominal'

  return {
    id: 'explorer',
    group: 'explorer',
    kind: 'explorer',
    name: 'Explorer',
    coords: track.position,
    tone: HEALTH_TONE[health] ?? TRACK_TONE[track.status],
    statusLabel: HEALTH_LABEL[health] ?? track.status,
    moving: track.status === 'MOVING',
    battery: null,
    lastUpdate: fix?.timestamp ?? state.lastSync,
    telemetry,
    note: fix ? 'Live GPS fix from the simulation engine.' : 'Simulated GPS position.',
  }
}

// Camp is a marker in its own right: it anchors the distance rings and the
// bearing line, so it has to be visible whenever those overlays are on.
function campFeature(state) {
  const camp = state.mapCamp
  if (!camp) return null
  return {
    id: 'camp',
    group: 'equipment',
    kind: 'habitat',
    name: camp.name ?? CAMP.name,
    coords: [camp.lat, camp.lon],
    tone: 'ok',
    statusLabel: 'Base camp',
    battery: null,
    lastUpdate: state.lastSync,
    telemetry: [{ label: 'Reference', value: camp.description ?? 'Distance origin' }],
    note: 'Base camp. Every distance on this map is measured from here.',
  }
}

// Every feature reads from the shared mission state, so the map follows the
// Simulation Lab in mock mode and the engine in live mode.
export function buildMapFeatures(state, track) {
  const live = state.mapFeatures
  const features = live ? [...live] : buildMockFeatures(state)

  features.push(explorerFeature(track, state))

  const camp = campFeature(state)
  if (camp) features.push(camp)

  if (live) {
    features.push(...(state.mapContacts ?? []))
    // Radio/satellite contacts are off-map by design; the map draws their bearing
    // lines, so they are not appended as features here.
  } else if (state.detection) {
    const { detection } = state
    features.push({
      id: 'contact',
      group: 'contact',
      kind: 'contact',
      name: `Contact ${detection.sector}`,
      coords: percentToLatLng(detection.x, detection.y),
      tone: 'critical',
      statusLabel: 'Security alert',
      moving: true,
      battery: null,
      lastUpdate: state.lastSync,
      telemetry: [
        { label: 'Distance from habitat', value: `${detection.distanceM} m` },
        { label: 'Sector', value: detection.sector },
      ],
      note: 'Thermal contact reported by the CH2019 perimeter (simulated)',
    })
  }

  return features
}

// The restricted slope is a fixed rehearsal-area feature with no backend record,
// so it is drawn in both modes; the weather and wildlife zones come from whichever
// source is active.
const RESTRICTED_ZONES = RESTRICTED_AREAS.map((area) => ({
  id: area.id,
  kind: 'restricted',
  name: area.name,
  center: parseCoords(area.coords),
  radiusM: area.radiusM,
}))

export function buildMapZones(state) {
  if (state.mapZones) {
    // The storm cell has its own dedicated layer (MapStormCell) with a heading
    // arrow and an ETA, so an environment alert pinned to the same cell would
    // draw the same circle twice. Keep only the non-storm zones here.
    return {
      zones: [...state.mapZones.filter((zone) => zone.kind !== 'storm'), ...RESTRICTED_ZONES],
      tracks: state.mapTracks ?? [],
    }
  }
  const mock = buildMockHazards(state)
  return {
    zones: [
      mock.heat,
      mock.security,
      ...mock.restricted.map((area) => ({ ...area, kind: 'restricted' })),
    ].filter(Boolean),
    tracks: [],
  }
}

// ------------------------------------------------------------------ mock mode
function buildMockFeatures(state) {
  const { subsystems, detection, lastSync } = state
  const waterStation = WAYPOINT_BY_ID['wp-cache']
  const helisurface = WAYPOINT_BY_ID.heli
  const ch2019Status = detection ? 'critical' : subsystems.ch2019.status

  return [
    {
      id: 'habitat',
      group: 'equipment',
      kind: 'habitat',
      name: CAMP.name,
      coords: CAMP_POSITION,
      ...subsystemStatus(subsystems.habitat),
      battery: null,
      lastUpdate: lastSync,
      telemetry: subsystemRows(subsystems.habitat),
      note: CAMP.note,
    },
    {
      id: waterStation.id,
      group: 'equipment',
      kind: 'water',
      name: waterStation.name,
      coords: parseCoords(waterStation.coords),
      ...subsystemStatus(subsystems.water),
      battery: null,
      lastUpdate: lastSync,
      telemetry: [{ label: 'Cache', value: waterStation.status }, ...subsystemRows(subsystems.water)],
      note: 'Simulated water station',
    },
    {
      id: 'solar',
      group: 'equipment',
      kind: 'solar',
      name: 'Solar installation',
      coords: parseCoords(SITE_BY_ID.solar.coords),
      ...subsystemStatus(subsystems.energy),
      battery: null,
      lastUpdate: lastSync,
      telemetry: subsystemRows(subsystems.energy),
      note: SITE_BY_ID.solar.detail,
    },
    {
      id: helisurface.id,
      group: 'equipment',
      kind: 'helisurface',
      name: helisurface.name,
      coords: parseCoords(helisurface.coords),
      tone: 'ok',
      statusLabel: helisurface.status,
      battery: null,
      lastUpdate: null,
      telemetry: [{ label: 'Pad size', value: '40 m' }],
      note: 'Static landing site',
    },
    {
      id: 'qrx16',
      group: 'equipment',
      kind: 'qrx16',
      name: 'QrX16 rover',
      coords: parseCoords(SITE_BY_ID.qrx16.coords),
      ...subsystemStatus(subsystems.qrx16),
      battery: subsystems.qrx16.value,
      lastUpdate: lastSync,
      telemetry: [{ label: 'Status', value: subsystems.qrx16.detail }],
      note: SITE_BY_ID.qrx16.detail,
    },
    {
      id: 'ch2019',
      group: 'equipment',
      kind: 'ch2019',
      name: 'CH2019 robot',
      coords: parseCoords(SITE_BY_ID.ch2019.coords),
      tone: SUBSYSTEM_TONE[ch2019Status],
      statusLabel: SUBSYSTEM_LABEL[ch2019Status],
      battery: subsystems.ch2019.value,
      lastUpdate: lastSync,
      telemetry: [
        {
          label: 'Status',
          value: detection ? `Contact ${detection.sector} · ${detection.distanceM} m` : subsystems.ch2019.detail,
        },
      ],
      note: SITE_BY_ID.ch2019.detail,
    },
    ...WAYPOINTS.filter((waypoint) => waypoint.kind === 'waypoint').map((waypoint) => ({
      id: waypoint.id,
      group: 'waypoint',
      kind: 'waypoint',
      name: waypoint.name,
      coords: parseCoords(waypoint.coords),
      tone: WAYPOINT_TONE[waypoint.status],
      statusLabel: waypoint.status,
      battery: null,
      lastUpdate: null,
      telemetry: [{ label: 'Status', value: waypoint.status }],
      note: 'Static waypoint',
    })),
  ]
}

function buildMockHazards(state) {
  const { detection, targets } = state
  return {
    heat:
      targets.condition === HEAT_CONDITION
        ? { id: 'heat', kind: 'heat', name: 'Extreme heat zone', center: CAMP_POSITION, radiusM: 700 }
        : null,
    storm:
      targets.condition === STORM_CONDITION
        ? { id: 'storm', kind: 'storm', name: 'Storm area', center: CAMP_POSITION, radiusM: 1500 }
        : null,
    security: detection
      ? {
          id: 'security',
          kind: 'security',
          name: `Security alert ${detection.sector}`,
          center: percentToLatLng(detection.x, detection.y),
          radiusM: 80,
        }
      : null,
    restricted: RESTRICTED_AREAS.map((area) => ({ ...area, center: parseCoords(area.coords) })),
  }
}

// In mock mode there is no engine writing a storm cell, so the scenario condition
// stands in for it: the same shape MapStormCell expects, parked upwind of camp.
export function buildMockStorm(state) {
  if (state.targets?.condition !== STORM_CONDITION) return null
  const [lat, lon] = CAMP_POSITION
  // Roughly 9 km NNW, matching the simulator's default spawn point.
  return {
    id: 'storm-cell',
    center: [lat + 0.065, lon - 0.05],
    radiusM: 2500,
    active: true,
    intensity: 0.8,
    headingDeg: 25,
    speedMps: 9,
    windFromDeg: 205,
    etaCamp: null,
    overhead: false,
    distanceToCampM: 9000,
  }
}
