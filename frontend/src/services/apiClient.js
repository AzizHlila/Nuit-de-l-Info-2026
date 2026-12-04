// Minimal HTTP client for the explorer API (backend/API_SPEC.md).
//
// No dependency: the whole surface is GET/POST/PATCH against one base URL, and
// the error envelope is already uniform, so `fetch` + one unwrap is enough.
//
// Base URL resolution:
//   VITE_API_BASE_URL set  -> absolute origin, e.g. http://localhost:8000
//   otherwise              -> same origin, and the Vite proxy forwards /api

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const API_ROOT = `${BASE_URL}/api/v1`

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'network_error', details = null, requestId = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.requestId = requestId
  }
}

function buildUrl(path, query) {
  const url = new URL(`${API_ROOT}${path}`, window.location.origin)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue
    // `from`/`to` are the spec's time-range params; keep arrays comma-joined.
    url.searchParams.set(key, Array.isArray(value) ? value.join(',') : String(value))
  }
  // Relative form so the dev proxy keeps working when BASE_URL is empty.
  return BASE_URL ? url.toString() : `${url.pathname}${url.search}`
}

async function request(method, path, { body, query, signal } = {}) {
  let response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (cause) {
    if (cause?.name === 'AbortError') throw cause
    throw new ApiError('Backend unreachable.', { code: 'network_error', details: { cause: String(cause) } })
  }

  const requestId = response.headers.get('X-Request-Id')

  if (response.status === 204) return null

  const text = await response.text()
  const payload = text ? safeJson(text) : null

  if (!response.ok) {
    // Error envelope: { error: { code, message, details }, request_id, timestamp }
    const error = payload?.error ?? {}
    throw new ApiError(error.message ?? `Request failed with ${response.status}.`, {
      status: response.status,
      code: error.code ?? 'http_error',
      details: error.details ?? null,
      requestId: payload?.request_id ?? requestId,
    })
  }

  return payload
}

function safeJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return { raw: text }
  }
}

export const api = {
  get: (path, options) => request('GET', path, options),
  post: (path, body, options) => request('POST', path, { ...options, body }),
  patch: (path, body, options) => request('PATCH', path, { ...options, body }),

  // --------------------------------------------------------------- modules
  system: {
    health: (options) => request('GET', '/system/health', options),
    scenario: (options) => request('GET', '/system/scenario', options),
    setScenario: (scenario, options) => request('POST', '/system/scenario', { ...options, body: { scenario } }),
    setSpeed: (speed, options) => request('PATCH', '/system/speed', { ...options, body: { speed } }),
    setStorm: (intensity, options) => request('POST', '/system/storm', { ...options, body: { intensity } }),
    setHeat: (offsetC, options) => request('POST', '/system/heat', { ...options, body: { offset_c: offsetC } }),
  },

  environment: {
    current: (options) => request('GET', '/environment/current', options),
    history: (query, options) => request('GET', '/environment/history', { ...options, query }),
    forecast: (query, options) => request('GET', '/environment/forecast', { ...options, query }),
  },

  health: {
    current: (options) => request('GET', '/health/current', options),
    history: (query, options) => request('GET', '/health/history', { ...options, query }),
    status: (options) => request('GET', '/health/status', options),
    vigilance: (options) => request('GET', '/health/vigilance', options),
    checkin: (kind, options) => request('POST', '/health/checkins', { ...options, body: { kind } }),
  },

  location: {
    current: (options) => request('GET', '/location/current', options),
    history: (query, options) => request('GET', '/location/history', { ...options, query }),
    route: (options) => request('GET', '/location/route', options),
  },

  map: {
    get: (options) => request('GET', '/map', options),
    contacts: (query, options) => request('GET', '/map/contacts', { ...options, query }),
  },

  devices: {
    list: (query, options) => request('GET', '/devices', { ...options, query }),
    status: (id, options) => request('GET', `/devices/${encodeURIComponent(id)}/status`, options),
    telemetry: (id, query, options) =>
      request('GET', `/devices/${encodeURIComponent(id)}/telemetry`, { ...options, query }),
  },

  alerts: {
    list: (query, options) => request('GET', '/alerts', { ...options, query }),
    active: (options) => request('GET', '/alerts/active', options),
    acknowledge: (id, note) =>
      request('PATCH', `/alerts/${encodeURIComponent(id)}/acknowledge`, {
        body: note ? { note } : undefined,
      }),
  },

  camp: {
    overview: (options) => request('GET', '/camp/overview', options),
    water: (options) => request('GET', '/camp/water', options),
    energy: (options) => request('GET', '/camp/energy', options),
    readiness: (options) => request('GET', '/camp/equipment/readiness', options),
    infrastructure: (options) => request('GET', '/camp/infrastructure', options),
    equipment: (options) => request('GET', '/camp/equipment', options),
  },

  missions: {
    current: (options) => request('GET', '/missions/current', options),
    tasks: (query, options) => request('GET', '/missions/tasks', { ...options, query }),
    updateTask: (id, patch, options) =>
      request('PATCH', `/missions/tasks/${encodeURIComponent(id)}`, { ...options, body: patch }),
  },

  checklists: {
    list: (query, options) => request('GET', '/checklists', { ...options, query }),
    setItem: (checklistId, itemId, done, note) =>
      request('PATCH', `/checklists/${encodeURIComponent(checklistId)}/items/${encodeURIComponent(itemId)}`, {
        body: note === undefined ? { done } : { done, note },
      }),
  },

  hq: {
    reports: (query, options) => request('GET', '/hq/reports', { ...options, query }),
    latest: (options) => request('GET', '/hq/reports/latest', options),
    transmit: (channel, note) =>
      request('POST', '/hq/reports', { body: note ? { channel, note } : { channel } }),
  },

  robots: {
    position: (id, query, options) =>
      request('GET', `/robots/${encodeURIComponent(id)}/position`, { ...options, query }),
    rescue: (id, options) => request('GET', `/robots/${encodeURIComponent(id)}/rescue`, options),
    orderRescue: (id, target, reason) =>
      request('POST', `/robots/${encodeURIComponent(id)}/rescue`, {
        body: reason ? { target, reason } : { target },
      }),
  },
}
