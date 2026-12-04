// Backend payload -> frontend state adapters.
//
// The API returns *measurement arrays* (`[{metric, value, unit, status}, ...]`)
// and the UI reducer works with *flat numbers* and different names. Every
// translation lives here so neither the pages nor the reducer learn about the
// wire format, and so the whole mapping is testable as pure functions.
//
// API_SPEC.md conventions worth remembering:
//   - timestamps are ISO 8601 UTC with a Z suffix
//   - environment air temperature is °C, wind speed is m/s
//   - the UI works in km/h for wind (the cards say "km/h" and the thresholds 30/50)

const MPS_TO_KMH = 3.6

// A measurement array is not a great lookup structure, so flatten it once.
export function measurementsToMap(payload) {
  const map = {}
  for (const measurement of payload?.measurements ?? []) {
    map[measurement.metric] = measurement
  }
  return map
}

function valueOf(map, metric, fallback = null) {
  const measurement = map[metric]
  return typeof measurement?.value === 'number' ? measurement.value : fallback
}

function numeric(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

// ------------------------------------------------------------------ environment
// GET /environment/current -> the reducer's `environment` slice + frame fields.
//
// Two of the UI's five readings have no direct API metric, so they are derived
// from ones that do. Both derivations are marked `derived` so nothing downstream
// can present them as measured:
//
//   - groundTemp: the station measures air temperature only. Bare desert sand
//     runs well above air temperature in sun and close to it at night, so it is
//     modelled from air temperature and solar irradiance.
//   - visibilityKm: the station reports dust concentration; visibility is fitted
//     to it (roughly 25 km in clean air, under 1 km in a dust storm).
export function visibilityForDust(dust) {
  if (typeof dust !== 'number') return 14
  const km = 40 - 38 * Math.min(dust, 1800) / 1800
  return Math.max(0.4, Math.min(25, Number(km.toFixed(1))))
}

export function groundTempFor(airTemp, irradiance) {
  if (typeof irradiance !== 'number') return airTemp
  // 0 W/m² at night (~equal), 1050 W/m² midday (~+17 °C on the sand surface).
  const lift = 17 * Math.min(Math.max(irradiance, 0), 1050) / 1050
  return Number((airTemp + lift).toFixed(1))
}

// The API names its conditions (sunny, sunny_dusty, dust_storm, sandstorm,
// night_clear) and the UI only knows three (`Clear`, `Heat haze`, `Sandstorm`)
// because those drive the hazard overlays. Translate here, not in the pages.
const CONDITION_LABEL = {
  sunny: 'Clear',
  night_clear: 'Clear',
  sunny_dusty: 'Clear',
  dust_storm: 'Sandstorm',
  sandstorm: 'Sandstorm',
}

export function conditionLabel(payload, { dust, airTemp }) {
  if (payload?.condition && CONDITION_LABEL[payload.condition]) {
    // `sunny_dusty` becomes Clear, but a heavy dust load still means Sandstorm.
    if (CONDITION_LABEL[payload.condition] === 'Clear' && typeof dust === 'number' && dust >= 700) {
      return 'Sandstorm'
    }
    return CONDITION_LABEL[payload.condition]
  }
  if (typeof dust === 'number' && dust >= 700) return 'Sandstorm'
  if (typeof airTemp === 'number' && airTemp >= 40) return 'Heat haze'
  return 'Clear'
}

export function toEnvironmentFrame(payload) {
  const map = measurementsToMap(payload)
  const airTemp = numeric(valueOf(map, 'air_temperature'), 32)
  const humidity = numeric(valueOf(map, 'humidity'), 18)
  const windSpeed = numeric(valueOf(map, 'wind_speed'), 9 / MPS_TO_KMH) * MPS_TO_KMH
  const dust = numeric(valueOf(map, 'dust_concentration'), null)
  const irradiance = numeric(valueOf(map, 'solar_irradiance'), null)

  return {
    condition: conditionLabel(payload, { dust, airTemp }),
    apiCondition: payload?.condition ?? null,
    groundTemp: groundTempFor(airTemp, irradiance),
    airTemp: Number(airTemp.toFixed(1)),
    humidity: Number(humidity.toFixed(1)),
    windSpeed: Number(windSpeed.toFixed(1)),
    visibilityKm: visibilityForDust(dust),
    dust,
    uvIndex: valueOf(map, 'uv_index', null),
    irradiance,
    feelsLike: valueOf(map, 'feels_like', null),
    status: payload?.overall_status ?? 'nominal',
    summary: payload?.summary ?? '',
    timestamp: payload?.timestamp ?? null,
    derived: ['groundTemp', 'visibilityKm'],
  }
}

// ----------------------------------------------------------------------- health
// GET /health/current -> the reducer's `vitals` slice.
//
// `movement` has no health metric; it is fetched from GET /health/vigilance
// (activity_level) and passed in, defaulting to a neutral value.
export function toVitalsFrame(payload, { movement = 34 } = {}) {
  const map = measurementsToMap(payload)
  return {
    heartRate: Math.round(numeric(valueOf(map, 'heart_rate'), 78)),
    bodyTemp: Number(numeric(valueOf(map, 'body_temperature'), 36.8).toFixed(1)),
    movement: Math.round(numeric(movement, 34)),
    spo2: valueOf(map, 'spo2', null),
    respiration: valueOf(map, 'respiration_rate', null),
    hydration: valueOf(map, 'hydration', null),
    fatigue: valueOf(map, 'fatigue_index', null),
    level: payload?.level ?? 'nominal',
    activity: payload?.activity ?? 'walking',
    timestamp: payload?.timestamp ?? null,
  }
}

// One frame combining both streams, which is what the telemetry listener wants.
export function toTelemetryFrame(environmentPayload, healthPayload, { receivedAt } = {}) {
  const env = toEnvironmentFrame(environmentPayload)
  const vitals = toVitalsFrame(healthPayload)
  return {
    receivedAt: receivedAt ?? env.timestamp ?? vitals.timestamp ?? new Date().toISOString(),
    groundTemp: env.groundTemp,
    airTemp: env.airTemp,
    humidity: env.humidity,
    windSpeed: env.windSpeed,
    visibilityKm: env.visibilityKm,
    heartRate: vitals.heartRate,
    bodyTemp: vitals.bodyTemp,
    movement: vitals.movement,
    condition: env.condition,
    // Kept so callers that want the detail (dust, uv, ...) do not refetch.
    raw: { environment: env, vitals },
  }
}

// ----------------------------------------------------------------------- alerts
const SEVERITY_FALLBACK = { critical: 'critical', warning: 'warning', info: 'info' }

// The API models escalation as `acknowledged` + `status`; the UI has an
// `escalation` label. Mapping keeps the AlertCard source/Tag components working.
export function escalationForAlert(alert) {
  if (alert.acknowledged?.at) return 'hq-acknowledged'
  if (alert.severity === 'critical') return 'hq-escalated'
  if (alert.severity === 'warning') return 'hq-notified'
  return 'none'
}

export function toAlert(alert) {
  return {
    id: alert.id,
    // The card renders `description`, the API calls it `message`.
    description: alert.message ?? '',
    title: alert.title ?? 'Alert',
    severity: SEVERITY_FALLBACK[alert.severity] ?? 'info',
    category: alert.category ?? 'environment',
    // The card prints a source *string*; the API nests an object.
    source: alert.source?.name ?? alert.source?.id ?? 'System',
    timestamp: alert.triggered_at ?? alert.updated_at ?? new Date().toISOString(),
    escalation: escalationForAlert(alert),
    status: alert.status ?? 'active',
    position: alert.position ?? null,
  }
}

export function toAlerts(payload) {
  const items = Array.isArray(payload) ? payload : payload?.items ?? []
  return items.map(toAlert)
}

// -------------------------------------------------------------------- history
// GET /environment/history and GET /health/history share one columnar shape:
// [{timestamp, values:{metric: number}}]. Row-by-row the two streams are separate,
// so `toHistoryRows` takes both payloads and merges them on timestamp — otherwise
// the history charts would show environment only and vitals would start empty.
export function toHistoryRows(environmentPayload, healthPayload) {
  const byTime = new Map()

  const rowFor = (time) => {
    if (!byTime.has(time)) {
      byTime.set(time, {
        time,
        groundTemp: null,
        airTemp: null,
        humidity: null,
        windSpeed: null,
        heartRate: null,
        bodyTemp: null,
      })
    }
    return byTime.get(time)
  }

  for (const item of environmentPayload?.items ?? []) {
    const values = item.values ?? {}
    const airTemp = numeric(values.air_temperature, null)
    const irradiance = numeric(values.solar_irradiance, null)
    const row = rowFor(item.timestamp)
    // Same derived model as toEnvironmentFrame: the station has no ground probe.
    row.groundTemp = airTemp === null ? null : groundTempFor(airTemp, irradiance)
    row.airTemp = airTemp
    row.humidity = numeric(values.humidity, null)
    row.windSpeed =
      typeof values.wind_speed === 'number'
        ? Number((values.wind_speed * MPS_TO_KMH).toFixed(1))
        : null
  }

  for (const item of healthPayload?.items ?? []) {
    const values = item.values ?? {}
    const row = rowFor(item.timestamp)
    row.heartRate = numeric(values.heart_rate, null)
    row.bodyTemp = numeric(values.body_temperature, null)
  }

  return [...byTime.values()].sort((a, b) => new Date(a.time) - new Date(b.time))
}

// ---------------------------------------------------------------- subsystems
// The UI renders exactly these seven cards from one object. The API splits the
// information across /camp/overview, /camp/energy, /camp/water,
// /camp/infrastructure and the robots in /map, so this adapter joins five payloads.
const SUBSYSTEM_META = {
  energy: { label: 'Energy', icon: 'Zap', metric: 'Battery bank' },
  water: { label: 'Water', icon: 'Droplets', metric: 'Reserve' },
  habitat: { label: 'Habitat', icon: 'Tent', metric: 'Shelter integrity' },
  communications: { label: 'Communications', icon: 'Radio', metric: 'Link quality' },
  security: { label: 'Security', icon: 'ShieldCheck', metric: 'Perimeter sensors' },
  qrx16: { label: 'QrX16 rover', icon: 'Truck', metric: 'Battery' },
  ch2019: { label: 'CH2019 robot', icon: 'Bot', metric: 'Battery' },
}

// The API reports component health as online/degraded/offline; the cards only
// know nominal/warning/critical.
const COMPONENT_STATUS = {
  online: 'nominal',
  nominal: 'nominal',
  degraded: 'warning',
  low: 'warning',
  maintenance: 'warning',
  offline: 'critical',
  critical: 'critical',
}

function componentStatus(value, fallback = 'nominal') {
  return COMPONENT_STATUS[value] ?? fallback
}

function metricValue(item, name) {
  return item?.metrics?.find((metric) => metric.metric === name)?.value ?? null
}

// Robots come from the /map payload rather than /devices: they carry `role`,
// which is what tells the transport mule and the patrol robot apart.
function robotStatus(robot) {
  if (!robot) return { status: 'warning', value: 0, detail: 'No telemetry' }
  const battery = robot.battery_percent ?? 0
  const status =
    robot.status === 'offline' ? 'critical' : robot.status === 'degraded' || battery < 25 ? 'warning' : 'nominal'
  // The mule reports follow | returning | manual | idle; the patrol robot reports
  // no mode at all and is always circling.
  const MODE = {
    follow: 'Following the explorer',
    returning: 'Returning to camp',
    manual: 'Under manual control',
    idle: 'Docked and standing by',
  }
  const mode =
    MODE[robot.mode] ??
    (robot.role === 'patrol' ? 'Patrolling the perimeter' : (robot.mode ?? 'Standing by'))
  const distanceKm = ((robot.distance_to_camp_m ?? 0) / 1000).toFixed(2)
  return {
    status,
    value: battery,
    detail: `${mode} · ${battery}% battery · ${distanceKm} km from camp`,
  }
}

export function toSubsystems({ overview, energy, water, infrastructure, robots, alerts }) {
  // `/camp/infrastructure` can be passed whole or already unwrapped; accept both.
  const items = Array.isArray(infrastructure) ? infrastructure : (infrastructure?.items ?? [])
  const findInfra = (predicate) => items.find(predicate)

  const byRole = Object.fromEntries((robots ?? []).map((robot) => [robot.role, robot]))
  const qrx16 = robotStatus(byRole.transport_mule)
  const ch2019 = robotStatus(byRole.patrol)

  const active = (alerts?.items ?? []).filter((alert) => alert.status === 'active')
  const perimeter = active.filter((alert) => ['wildlife', 'security'].includes(alert.category))
  const security = perimeter.length
    ? {
        status: perimeter.some((alert) => alert.severity === 'critical') ? 'critical' : 'warning',
        value: Math.max(0, 100 - perimeter.length * 20),
        detail: `${perimeter.length} active contact${perimeter.length > 1 ? 's' : ''} · patrol holding`,
      }
    : { status: 'nominal', value: 100, detail: 'All sectors armed · 0 contacts' }

  const shelters = items.filter((item) => item.type === 'shelter')
  const habitatTemp = shelters.map((item) => metricValue(item, 'internal_temperature')).find((v) => v !== null) ?? null
  const habitatDegraded = shelters.find((item) => item.status !== 'online')

  const comms = findInfra((item) => item.type === 'communication')
  const commsSignal = metricValue(comms, 'signal_strength')
  // -70 dBm is a usable link; below -90 dBm the satellite handset drops out.
  const commsPercent =
    typeof commsSignal === 'number'
      ? Math.round(Math.min(100, Math.max(0, (commsSignal + 100) * 5)))
      : comms
        ? 60
        : 0

  return {
    energy: {
      ...SUBSYSTEM_META.energy,
      status: componentStatus(energy?.status),
      value: energy?.battery?.percent ?? overview?.energy?.battery_percent ?? 0,
      unit: '%',
      detail: `Solar ${energy?.solar?.output_w ?? overview?.energy?.solar_output_w ?? 0} W · wind ${energy?.wind?.output_w ?? overview?.energy?.wind_output_w ?? 0} W · autonomy ${energy?.autonomy_hours ?? 0} h`,
    },
    water: {
      ...SUBSYSTEM_META.water,
      status: componentStatus(water?.status),
      value: water?.tanks?.[0]?.percent ?? overview?.water?.reserve_percent ?? 0,
      unit: '%',
      detail: `${water?.total_reserve_l ?? 0} L stored · ${water?.days_remaining ?? overview?.water?.days_remaining ?? 0} days left`,
    },
    habitat: {
      ...SUBSYSTEM_META.habitat,
      status: componentStatus(habitatDegraded?.status),
      value: habitatDegraded ? 76 : 94,
      unit: '%',
      detail:
        habitatTemp !== null
          ? `Interior ${habitatTemp} °C · ${shelters.length} shelter node${shelters.length > 1 ? 's' : ''}`
          : 'Shelter reporting nominal',
    },
    communications: {
      ...SUBSYSTEM_META.communications,
      status: componentStatus(comms?.status, comms ? 'nominal' : 'critical'),
      value: commsPercent,
      unit: '%',
      detail: comms
        ? `Satellite link ${comms.status} · ${typeof commsSignal === 'number' ? `${commsSignal} dBm` : 'no signal metric'}`
        : 'No communication node reporting',
    },
    security: { ...SUBSYSTEM_META.security, unit: '%', ...security },
    qrx16: { ...SUBSYSTEM_META.qrx16, unit: '%', ...qrx16 },
    ch2019: { ...SUBSYSTEM_META.ch2019, unit: '%', ...ch2019 },
  }
}

// ------------------------------------------------------------------ checklist
// The API's checklist items (`cl-pre-departure-1`, `cl-daily-3`) and the UI's
// protocol tasks (`log-daily`, `solar-clean`) are different vocabularies, so this
// table is the one place that maps a task to the item that persists it. Tasks
// with no backend counterpart stay local-only — that is deliberate, not a gap.
export const TASK_API_ITEM = {
  'log-cache': 'cl-daily-1',
  'solar-clean': 'cl-daily-2',
  'log-daily': 'cl-daily-3',
  'log-incident': 'cl-daily-4',
  'survival-beacon': 'cl-pre-departure-5',
  'habitat-canopy': 'cl-arrival-1',
  'solar-output': 'cl-arrival-2',
  'habitat-filter': 'cl-arrival-3',
}

// GET /checklists -> the two maps the reducer needs, keyed by *task* id so the
// protocol page can look up a task and get its persisted state and its parent
// checklist in one hop. Items with no matching task are simply ignored.
export function toProtocolState(payload) {
  const itemToChecklist = {}
  const itemDone = {}
  for (const checklist of payload?.items ?? []) {
    for (const item of checklist.items ?? []) {
      itemToChecklist[item.id] = checklist.id
      itemDone[item.id] = Boolean(item.done)
    }
  }

  const taskStatus = {}
  const byItem = {}
  for (const [taskId, itemId] of Object.entries(TASK_API_ITEM)) {
    if (!(itemId in itemToChecklist)) continue
    byItem[taskId] = itemToChecklist[itemId]
    taskStatus[taskId] = itemDone[itemId]
  }
  return { taskStatus, byItem }
}

// ------------------------------------------------------------------- mission
// The backend's mission payload is the *day's* traverse, not the whole expedition:
// its `progress` is how far along the day's route the explorer is, and its
// `started_at` is today at 06:00. Neither can answer "which day of the 121 is
// this", so the day number comes from the mission clock and stays local.
export function missionDayFor(payload, { fallbackDay }) {
  const reported = payload?.expedition_day
  return typeof reported === 'number' && reported > 0 ? Math.trunc(reported) : fallbackDay
}

// --------------------------------------------------------------- location/map
// The explorer fix appears in two shapes: GET /location/current nests the
// coordinates under `position`, while the pin inside GET /map puts `lat`/`lon`
// at the top level. Accept both.
export function toExplorer(payload) {
  const position = payload?.position ?? {}
  return {
    lat: position.lat ?? payload?.lat ?? null,
    lon: position.lon ?? payload?.lon ?? null,
    altitudeM: position.altitude_m ?? payload?.altitude_m ?? null,
    heading: payload?.heading_deg ?? null,
    speedMps: payload?.speed_mps ?? null,
    accuracyM: payload?.accuracy_m ?? null,
    distanceFromCampM: payload?.distance_to_camp_m ?? null,
    onRoute: payload?.on_route ?? true,
    fix: payload?.fix ?? null,
    satellites: payload?.satellites ?? null,
    timestamp: payload?.timestamp ?? null,
  }
}

function toWaypoint(waypoint) {
  return {
    id: waypoint.id,
    name: waypoint.name,
    lat: waypoint.lat,
    lon: waypoint.lon,
    reached: Boolean(waypoint.reached),
    reachedAt: waypoint.reached_at ?? waypoint.eta ?? null,
  }
}

// GeoJSON puts longitude first; Leaflet wants latitude first. The route polyline
// from GET /map is in GeoJSON order, every other coordinate in the payload is
// already {lat, lon}.
export function toLatLng([lon, lat]) {
  return [lat, lon]
}

// GET /location/route nests its waypoints inside `legs`, and only /map exposes a
// flat polyline. Accept both: flatten the legs in index order, and fall back to a
// top-level `waypoints` array when the payload has one.
export function toRoute(payload) {
  const legs = [...(payload?.legs ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
  const waypoints = legs.length
    ? legs.flatMap((leg) => leg.waypoints ?? [])
    : (payload?.waypoints ?? [])
  const polyline = payload?.polyline ?? []

  return {
    id: payload?.route_id ?? payload?.id ?? null,
    name: payload?.name ?? null,
    status: payload?.status ?? null,
    progressPercent: payload?.progress_percent ?? 0,
    completedDistanceM: payload?.completed_distance_m ?? 0,
    totalDistanceM: payload?.total_distance_m ?? 0,
    currentLegIndex: payload?.current_leg_index ?? null,
    waypoints: waypoints.map(toWaypoint),
    path: polyline.map(toLatLng),
    // Per-leg geometry and status. Empty when the payload is the flat /map route,
    // which is why the map falls back to the completed/planned split.
    legs: (payload?.legs ?? []).map((leg) => ({
      index: leg.index ?? 0,
      name: leg.name ?? `Leg ${leg.index ?? 0}`,
      status: leg.status ?? 'planned',
      path: (leg.polyline ?? []).map(toLatLng),
    })),
  }
}

// ------------------------------------------------------------------------ map
// GET /map -> everything the map page draws: pins, the planned route, the live
// explorer fix, and the alerts that carry a position.
//
// Marker `kind` is the vocabulary the Leaflet layer styles (see index.css):
// habitat | water | solar | equipment | helisurface | qrx16 | ch2019 | waypoint
// | explorer | contact. Anything the API adds later degrades to `equipment`.
const INFRA_KIND = {
  solar_array: 'solar',
  water_pump: 'water',
}

const ROBOT_KIND = {
  transport_mule: 'qrx16',
  patrol: 'ch2019',
}

const PIN_TONE = { online: 'ok', degraded: 'warning', offline: 'critical', unknown: 'info' }
const PIN_LABEL = { online: 'Online', degraded: 'Degraded', offline: 'Offline' }
const SEVERITY_TONE = { critical: 'critical', warning: 'warning', info: 'info' }

// Alerts with a position become either a hazard zone (environment) or a contact
// marker (wildlife / security). The rest (health, camp, device, mission) already
// have a dedicated panel and would only overlap the explorer or habitat marker.
const ZONE_KIND = { environment: 'storm' }
const CONTACT_CATEGORIES = new Set(['wildlife', 'security'])

function pinTelemetry(pin) {
  const rows = []
  if (pin.description) rows.push({ label: 'Location', value: pin.description })
  if (typeof pin.distance_to_camp_m === 'number') {
    rows.push({ label: 'Distance from camp', value: `${(pin.distance_to_camp_m / 1000).toFixed(2)} km` })
  }
  if (pin.type) rows.push({ label: 'Type', value: pin.type.replace(/_/g, ' ') })
  if (pin.role) rows.push({ label: 'Role', value: pin.role.replace(/_/g, ' ') })
  if (pin.mode) rows.push({ label: 'Mode', value: pin.mode.replace(/_/g, ' ') })
  if (typeof pin.heading_deg === 'number') rows.push({ label: 'Heading', value: `${pin.heading_deg}°` })
  if (typeof pin.speed_mps === 'number') rows.push({ label: 'Speed', value: `${pin.speed_mps} m/s` })
  if (pin.fix) rows.push({ label: 'GPS fix', value: `${pin.fix} · ${pin.satellites ?? '—'} sats` })
  if (typeof pin.on_route === 'boolean') rows.push({ label: 'On route', value: pin.on_route ? 'Yes' : 'Off route' })
  return rows
}

// Fixed assets (helipad, waypoints) have no `status`; they report `reached` or
// nothing at all, so the label falls back per kind instead of saying "Unknown".
function pinState(pin, kind) {
  if (pin.status) {
    return { tone: PIN_TONE[pin.status] ?? 'info', statusLabel: PIN_LABEL[pin.status] ?? pin.status }
  }
  if (kind === 'waypoint') {
    return pin.reached
      ? { tone: 'ok', statusLabel: 'Reached' }
      : { tone: 'info', statusLabel: 'Pending' }
  }
  if (kind === 'helisurface') return { tone: 'ok', statusLabel: 'Available' }
  return { tone: 'info', statusLabel: 'Static' }
}

function pinToFeature(pin, kind) {
  return {
    id: pin.id,
    group: kind === 'waypoint' ? 'waypoint' : 'equipment',
    kind,
    name: pin.name,
    coords: [pin.lat, pin.lon],
    ...pinState(pin, kind),
    battery: typeof pin.battery_percent === 'number' ? pin.battery_percent : null,
    lastUpdate: pin.timestamp ?? pin.last_seen ?? pin.reached_at ?? null,
    telemetry: pinTelemetry(pin),
    note: pin.description ? `${pin.name} · ${pin.description}` : 'Live from the simulation engine.',
  }
}

function alertToFeature(alert) {
  return {
    id: alert.id,
    group: 'contact',
    kind: 'contact',
    name: alert.name,
    coords: [alert.lat, alert.lon],
    tone: SEVERITY_TONE[alert.severity] ?? 'info',
    statusLabel: alert.category,
    moving: Boolean(alert.moving),
    battery: null,
    lastUpdate: alert.triggered_at ?? null,
    telemetry: [
      { label: 'Category', value: alert.category },
      ...(alert.description ? [{ label: 'Location', value: alert.description }] : []),
      ...(typeof alert.distance_to_camp_m === 'number'
        ? [{ label: 'Distance from camp', value: `${alert.distance_to_camp_m} m` }]
        : []),
      ...(alert.message ? [{ label: 'Message', value: alert.message }] : []),
    ],
    note: alert.message ?? `Active ${alert.category} alert`,
  }
}

function alertToZone(alert) {
  return {
    id: alert.id,
    kind: ZONE_KIND[alert.category] ?? 'security',
    name: alert.name,
    center: [alert.lat, alert.lon],
    radiusM: alert.accuracy_m ?? 1200,
    severity: alert.severity,
  }
}

// A zone can also carry the path its centre followed (a storm cell, an animal).
// Those points arrive as {at, lat, lon} objects; Leaflet wants [lat, lon] tuples.
function alertToTrack(alert) {
  const points = alert.track ?? []
  if (!alert.moving || points.length < 2) return null
  return {
    id: alert.id,
    kind: ZONE_KIND[alert.category] ?? 'security',
    points: points.map((point) => [point.lat, point.lon]),
  }
}

// ------------------------------------------------------------ extra map layers
// Equipment status drives the marker tone; a stove on fire and a stove in the
// cupboard are not the same thing.
const EQUIPMENT_TONE = { ready: 'ok', in_use: 'info', low_battery: 'warning', faulty: 'critical' }
const EQUIPMENT_LABEL = { ready: 'Ready', in_use: 'In use', low_battery: 'Low battery', faulty: 'Faulty' }

function equipmentToFeature(item) {
  return {
    id: item.id,
    // Camp kit and explorer kit are different overlays: one is inventory, the
    // other is what the explorer is carrying.
    group: item.anchor === 'explorer' ? 'kit' : 'equipment',
    kind: 'equipment',
    name: item.name,
    coords: [item.lat, item.lon],
    tone: EQUIPMENT_TONE[item.status] ?? 'info',
    statusLabel: EQUIPMENT_LABEL[item.status] ?? item.status ?? 'Unknown',
    battery: typeof item.battery_percent === 'number' ? item.battery_percent : null,
    lastUpdate: item.last_checked ?? null,
    telemetry: [
      { label: 'Category', value: item.category ?? '—' },
      { label: 'Assigned to', value: item.assigned_to ?? 'camp' },
      { label: 'Quantity', value: String(item.quantity ?? 1) },
    ],
    note:
      item.anchor === 'explorer'
        ? 'Carried by the explorer.'
        : 'Stored at camp. Not surveyed — pinned to the camp reference point.',
  }
}

// Radio/satellite contacts sit far outside the viewport, so they are drawn as
// bearing indicators at the map edge rather than pins.
const CONTACT_TONE = { reachable: 'ok', standby: 'info', unreachable: 'critical' }

function radioContactToFeature(contact) {
  return {
    id: contact.id,
    group: 'contact',
    kind: 'contact',
    name: contact.name,
    coords: [contact.lat, contact.lon],
    tone: CONTACT_TONE[contact.status] ?? 'info',
    statusLabel: contact.status ?? 'unknown',
    battery: null,
    lastUpdate: contact.last_contact_at ?? null,
    telemetry: [
      ...(contact.role ? [{ label: 'Role', value: contact.role.replace(/_/g, ' ') }] : []),
      ...(contact.organisation ? [{ label: 'Organisation', value: contact.organisation }] : []),
      ...(contact.channel ? [{ label: 'Channel', value: contact.channel.replace(/_/g, ' ') }] : []),
      ...(contact.frequency ? [{ label: 'Frequency', value: contact.frequency }] : []),
      ...(typeof contact.distance_to_camp_m === 'number'
        ? [{ label: 'Distance', value: `${(contact.distance_to_camp_m / 1000).toFixed(1)} km` }]
        : []),
    ],
    note: contact.description ? `Off-map: ${contact.description}.` : 'Off-map radio contact.',
  }
}

// The storm cell is its own layer: a circle that moves every tick, with a heading
// arrow and an ETA to camp. It is drawn whether or not an alert is active.
function stormToLayer(storm) {
  if (!storm || typeof storm.lat !== 'number') return null
  return {
    id: 'storm-cell',
    center: [storm.lat, storm.lon],
    radiusM: storm.radius_m ?? storm.accuracy_m ?? 2500,
    active: Boolean(storm.active),
    intensity: storm.intensity ?? 0,
    headingDeg: storm.heading_deg ?? null,
    speedMps: storm.speed_mps ?? null,
    windFromDeg: storm.wind_from_deg ?? null,
    etaCamp: storm.eta_camp ?? null,
    overhead: Boolean(storm.overhead),
    distanceToCampM: storm.distance_to_camp_m ?? null,
  }
}

export function toMapModel(payload) {
  const features = [
    ...(payload?.habitat ?? []).map((pin) => pinToFeature(pin, 'habitat')),
    ...(payload?.infrastructure ?? []).map((pin) =>
      pinToFeature(pin, INFRA_KIND[pin.type] ?? 'equipment'),
    ),
    ...(payload?.helipad ?? []).map((pin) => pinToFeature(pin, 'helisurface')),
    ...(payload?.robots ?? []).map((pin) => pinToFeature(pin, ROBOT_KIND[pin.role] ?? 'equipment')),
    ...(payload?.route?.waypoints ?? []).map((waypoint) => pinToFeature(waypoint, 'waypoint')),
    ...(payload?.equipment ?? []).map(equipmentToFeature),
  ]

  const alerts = payload?.alerts ?? []
  const positioned = alerts.filter((alert) => typeof alert.lat === 'number' && typeof alert.lon === 'number')

  return {
    center: payload?.center ?? null,
    bounds: payload?.bounds ?? null,
    counts: payload?.counts ?? null,
    generatedAt: payload?.generated_at ?? null,
    explorer: payload?.explorer ? toExplorer(payload.explorer) : null,
    route: payload?.route ? toRoute(payload.route) : null,
    // Kept raw because the subsystem cards need `role`, `mode` and battery, which
    // the styled marker feature does not carry.
    robots: payload?.robots ?? [],
    camp: payload?.camp ?? null,
    rings: payload?.rings ?? [],
    storm: stormToLayer(payload?.storm),
    robotTrails: (payload?.robot_trails ?? [])
      .filter((trail) => (trail.points ?? []).length > 1)
      .map((trail) => ({ id: trail.id, role: trail.role, points: trail.points })),
    features,
    contacts: positioned.filter((alert) => CONTACT_CATEGORIES.has(alert.category)).map(alertToFeature),
    // Radio/voice contacts are a different kind of "contact" from a wildlife
    // alert; keep both under one list so the map can show everything physical.
    radioContacts: (payload?.contacts ?? []).map(radioContactToFeature),
    zones: positioned.filter((alert) => alert.category === 'environment').map(alertToZone),
    tracks: positioned.map(alertToTrack).filter(Boolean),
  }
}
