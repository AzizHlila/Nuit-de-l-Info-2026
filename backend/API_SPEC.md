# Explorer Assistance Platform — API Specification v1

**Status:** Draft for frontend integration — **mock data only**
**Owner:** Backend
**Base URL:** `http://localhost:8000/api/v1`
**Last updated:** 2026-12-03

---

## 1. Overview

This document defines the REST contract between the FastAPI backend and the web frontend of the
explorer assistance platform (long expedition, Namib Desert conditions).

For the first version:

- Every endpoint returns **static mock JSON** produced from `backend/app/mock/v1/*.json`.
- No database, no authentication, no MQTT, no physical IoT devices.
- Later, the same response shapes are produced by the simulation engine
  (`app/simulation/engine.py`) and eventually by real devices. **The frontend contract does not change.**
- Live updates are optional; the frontend may poll. A WebSocket channel is planned (see §20, step 8) but not required.
- The contract follows the official subject (`LaNuitDeLInfo2026-Sujet-2-Explorateur-2018.pdf`): cockpit numérique,
  check-lists and task follow-up, habitat/water/energy, robots (transport mule + patrol), and life remote assistance
  towards Star Command HQ. See §1.4 for the subject-to-endpoint mapping.

### 1.1 Conventions

| Topic | Rule |
|---|---|
| Base prefix | `/api/v1` |
| Content type | `application/json` |
| Naming | `snake_case` for JSON **field names**; paths use lowercase plural nouns (`/devices`, `/alerts`); ID values are opaque strings and may contain dashes (`dev-ws-01`) |
| Timestamps | ISO 8601, **UTC**, always with `Z` suffix — `2026-12-03T10:15:00Z` |
| Durations | ISO 8601 duration strings where relevant (`PT24H`) |
| Units | Explicit `unit` field per measurement; never implied |
| IDs | Opaque strings (`dev-ws-01`, `alert-0007`, `task-03`). Never parse them. |
| Booleans | `true` / `false` |
| Nulls | Fields are always present; unknown values are `null` (never omitted) |
| Enum values | lowercase `snake_case`, documented in §17 |
| Lists | Paginated envelope: `{ "items": [...], "total": 42, "limit": 50, "offset": 0 }` |
| Single resources | Returned as a bare object (no envelope) |
| Time ranges | `from` / `to` query params are ISO 8601 UTC, **inclusive** |
| Pagination | `limit` (default 50, max 200), `offset` (default 0) |
| Versioning | Breaking changes require `/api/v2` |

### 1.2 Standard headers

- Responses include `X-Request-Id`.
- Mock responses include `X-Data-Source: mock`. Clients must **not** depend on it; it is a debug aid.
- No `Authorization` header is required in v1.

### 1.3 Subject mapping

Where each challenge of the official subject is served. Use this table when explaining the demo.

| Subject challenge | Endpoints |
|---|---|
| Cockpit numérique portable (env, position, itinéraire, météo temps réel + prévisionnelle) | `/dashboard`, `/environment/current`, `/environment/history`, `/environment/forecast`, `/location/*` |
| Alertes (orage imminent, présence de serpent) | `/alerts`, `/alerts/active` (`category: environment` / `wildlife`) |
| Check-lists, planification, suivi des tâches | `/checklists`, `/missions/current`, `/missions/tasks`, `PATCH /missions/tasks/{id}` |
| « Ai-je tout pris ? Est-ce opérationnel ? » | `/camp/equipment`, `/camp/equipment/readiness` |
| Habitat, eau, énergie (panneaux solaires et éoliennes) | `/camp/overview`, `/camp/water`, `/camp/energy`, `/camp/infrastructure` |
| Robots : mule de transport, robot de patrouille | `/robots`, `/robots/{id}`, `/robots/{id}/rescue` |
| Télé-assistance vie (actif, conscient, réactif) | `/health/vigilance`, `POST /health/checkins`, `/health/status` |
| Transmission au QG central (Star Command) | `/hq/reports`, `/hq/reports/latest`, `POST /hq/reports` |

### 1.4 Standard HTTP status codes

| Code | Meaning |
|---|---|
| `200` | Success |
| `202` | Accepted (command queued, e.g. scenario switch) |
| `204` | Success, no body (not used in v1) |
| `400` | Malformed request (bad enum value, bad timestamp format) |
| `404` | Resource not found |
| `409` | State conflict (e.g. acknowledging an already resolved alert) |
| `422` | Validation error (FastAPI/Pydantic default) |
| `500` | Unexpected server error |
| `503` | Simulation engine not running |

---

## 2. Endpoint index

| Module | Method | Path | Purpose |
|---|---|---|---|
| Dashboard | GET | `/dashboard` | Aggregated snapshot for the main screen |
| Environment | GET | `/environment/current` | Latest weather readings |
| Environment | GET | `/environment/history` | Time series of weather metrics |
| Environment | GET | `/environment/forecast` | Short-term mock forecast |
| Health | GET | `/health/current` | Latest vitals |
| Health | GET | `/health/history` | Time series of vitals |
| Health | GET | `/health/activity` | Activity buckets (rest / effort) |
| Health | GET | `/health/status` | Aggregated health status + recommendations |
| Health | GET | `/health/vigilance` | Vigilance: last check-in, reactivity, consciousness |
| Health | POST | `/health/checkins` | Explorer "I am OK" check-in |
| Location | GET | `/location/current` | Current position |
| Location | GET | `/location/history` | Past track points |
| Location | GET | `/location/route` | Planned route + progress |
| Map | GET | `/map` | Every map layer: habitat, infrastructure, helipad, robots, explorer, route, alerts |
| Map | GET | `/map/contacts` | Radio / satellite contacts with positions |
| Devices | GET | `/devices` | Single inventory: devices **and** robots (full records) |
| Devices | GET | `/devices/{device_id}/status` | Connection / battery / health of the device |
| Devices | GET | `/devices/{device_id}/telemetry` | Generic measurements from one device |
| Alerts | GET | `/alerts` | Alert list with full records and `track` |
| Alerts | GET | `/alerts/active` | Currently active alerts (badge / banner) |
| Alerts | PATCH | `/alerts/{alert_id}/acknowledge` | Acknowledge an alert |
| Camp | GET | `/camp/overview` | Water + energy + infrastructure summary |
| Camp | GET | `/camp/water` | Water reserves and consumption |
| Camp | GET | `/camp/energy` | Energy production, storage, consumption |
| Camp | GET | `/camp/infrastructure` | Structures, solar/wind arrays, comms, sensors |
| Camp | GET | `/camp/equipment` | Equipment inventory with battery / status |
| Camp | GET | `/camp/equipment/readiness` | Can the explorer leave with this sortie kit? |
| Robots | GET | `/robots/{robot_id}/position` | Robot trail, sampled every 10 s |
| Robots | GET | `/robots/{robot_id}/rescue` | Current rescue / auto-return state |
| Robots | POST | `/robots/{robot_id}/rescue` | Order auto-return to camp or helipad |
| HQ | GET | `/hq/reports` | Status reports sent to Star Command |
| HQ | GET | `/hq/reports/latest` | Last transmitted status |
| HQ | POST | `/hq/reports` | Transmit a status report |
| Mission | GET | `/missions/current` | Active mission metadata and progress |
| Mission | GET | `/missions/tasks` | Task list with filters, each task carrying its history |
| Mission | PATCH | `/missions/tasks/{task_id}` | Update task (status, progress, notes) |
| Checklists | GET | `/checklists` | Checklists **with items** (no detail endpoint) |
| Checklists | PATCH | `/checklists/{checklist_id}/items/{item_id}` | Check / uncheck an item |
| System (dev) | GET | `/system/health` | Engine state, scenario, speed, tick counters |
| System (dev) | GET | `/system/scenario` | Current simulation scenario |
| System (dev) | POST | `/system/scenario` | Switch scenario (`normal`, `heatstroke`, `storm`) |
| System (dev) | PATCH | `/system/speed` | Change simulation speed |
| System (dev) | POST | `/system/storm` | Set storm intensity (moves the storm cell) |
| System (dev) | POST | `/system/heat` | Set an ambient heat offset |

Pagination applies only where the endpoint lists a collection. Aggregate endpoints (`/dashboard`,
`/environment/current`, `/health/current`, `/health/status`, `/location/current`, `/location/route`,
`/camp/overview`, `/camp/water`, `/camp/energy`, `/camp/equipment/readiness`, `/missions/current`,
`/alerts/active`, `/health/vigilance`, `/robots/{robot_id}/rescue`, `/hq/reports/latest`) return a single
object and accept no pagination params.

> `/health/*` refers to the **explorer's health**. The backend liveness probe lives under `/system/health`
> to avoid ambiguity.

---

## 3. Common data models

### 3.1 `Measurement`

Base shape reused by environment, health, camp and device telemetry.

```json
{
  "metric": "air_temperature",
  "value": 41.5,
  "unit": "°C",
  "timestamp": "2026-12-03T10:15:00Z",
  "quality": "ok",
  "status": "normal"
}
```

| Field | Type | Notes |
|---|---|---|
| `metric` | string | Enum-like, documented per endpoint |
| `value` | number \| boolean \| string | Scalar only |
| `unit` | string | `"°C"`, `"%"`, `"% SpO2"`, `"bpm"`, `"m/s"`, `"hPa"`, `"W"`, `"Wh"`, `"L"`, `"m"`, `"V"`, `"index"` |
| `timestamp` | ISO 8601 UTC | Measurement time |
| `quality` | `ok` \| `suspect` \| `missing` | Data trustworthiness |
| `status` | `normal` \| `low` \| `high` \| `critical_low` \| `critical_high` | Threshold evaluation |

For **compact summary objects** (dashboard tiles, campaign overview) the unit is embedded in the field name
instead — `battery_percent`, `solar_output_w`, `distance_to_camp_m` — so tiles render without a lookup.

Rules:

- Full resources and `Measurement`-style lists: `value` + `unit` sibling fields.
- Dashboard / camp overview nested summaries: suffixed field names.
- History responses (§5.2, §6.2, §8.4): columnar — one entry per timestamp with a `values` map,
  plus a single `units` map per response.
- Percentages are always the bare key `*_percent` in `%`; never `0.62` for 62%.

### 3.2 `Device`

```json
{
  "id": "dev-ws-01",
  "name": "Camp Weather Station",
  "type": "weather_station",
  "model": "MockStation v1",
  "location": { "lat": -24.4798, "lon": 15.2281, "description": "camp_center" },
  "status": "online",
  "battery": { "level": 87, "unit": "%", "charging": false },
  "connection": "connected",
  "firmware": "1.4.2-mock",
  "last_seen": "2026-12-03T10:14:52Z",
  "registered_at": "2026-11-28T09:00:00Z"
}
```

### 3.3 `Alert`

Every alert carries the **position where it was detected**, so the frontend can drop it on the map. A snake
sighting is only actionable with a position; a device alert reports the device's own location.

```json
{
  "id": "alert-0008",
  "category": "wildlife",
  "severity": "warning",
  "status": "active",
  "title": "Snake detected near the camp",
  "message": "Perimeter patrol detected a snake 42 m from the shelter, moving north.",
  "source": { "type": "robot", "id": "dev-robot-02", "name": "Perimeter patrol CH2019" },
  "position": { "lat": -24.727012, "lon": 15.342391, "accuracy_m": 6.0, "description": "42 m north of the shelter" },
  "triggered_at": "2026-12-03T10:13:30Z",
  "acknowledged": { "at": null, "by": null, "note": null },
  "resolved_at": null,
  "data": { "species": "snake", "distance_m": 42, "bearing_deg": 12 }
}
```

| Field | Notes |
|---|---|
| `position` | Always present. `lat`/`lon` are required; `altitude_m`, `accuracy_m` and `description` give the map pin its precision and label. |
| `position` for `category: location` | The point **where the incident happened**, not the current explorer position. |

### 3.4 `GeoPoint`

```json
{
  "lat": -24.727390,
  "lon": 15.342391,
  "altitude_m": 607.5,
  "timestamp": "2026-12-03T10:15:00Z"
}
```

Base camp is `-24.727390, 15.342391` (Namib desert). Every coordinate in `app/mock/v1` and in
`app/simulation/geo.py` derives from it; `scripts/shift_geo.py` re-anchors the dataset.

### 3.5 `Task`

```json
{
  "id": "task-03",
  "mission_id": "mission-01",
  "title": "Repair solar array cable",
  "description": "Replace damaged MC4 connector on array B.",
  "status": "in_progress",
  "priority": "high",
  "assignee": "explorer",
  "progress": 40,
  "due_at": "2026-12-03T16:00:00Z",
  "created_at": "2026-12-02T18:20:00Z",
  "updated_at": "2026-12-03T09:45:00Z",
  "tags": ["maintenance", "energy"],
  "notes": "Cable run along the northern rack."
}
```

### 3.6 `Checklist` / `ChecklistItem`

```json
{
  "id": "cl-pre-departure",
  "type": "pre_departure",
  "title": "Pre-departure checks",
  "status": "in_progress",
  "progress": { "completed": 4, "total": 7 },
  "updated_at": "2026-12-03T08:10:00Z",
  "items": [
    {
      "id": "cl-pre-departure-3",
      "label": "Fill water jerrycans",
      "done": true,
      "required": true,
      "done_at": "2026-12-03T08:10:00Z",
      "note": null
    }
  ]
}
```

---

## 4. Dashboard

### 4.1 `GET /dashboard`

One aggregated call for the home screen. The frontend should render this page from **this endpoint only**,
then load the dedicated module endpoints when the user navigates into a module.

**Query params:** none.

**Response `200`**

```json
{
  "generated_at": "2026-12-03T10:15:00Z",
  "scenario": "normal",
  "explorer": {
    "id": "exp-01",
    "name": "Explorer",
    "status": "active",
    "day": 4,
    "timezone": "Africa/Windhoek"
  },
  "environment": {
    "summary": "Hot and dry, strong crosswind",
    "timestamp": "2026-12-03T10:15:00Z",
    "metrics": [
      { "metric": "air_temperature", "value": 41.5, "unit": "°C", "status": "high" },
      { "metric": "humidity", "value": 12, "unit": "%", "status": "low" },
      { "metric": "wind_speed", "value": 18.4, "unit": "m/s", "status": "high" }
    ],
    "overall_status": "warning"
  },
  "health": {
    "level": "elevated",
    "metrics": [
      { "metric": "heart_rate", "value": 158, "unit": "bpm", "status": "high" },
      { "metric": "spo2", "value": 96, "unit": "% SpO2", "status": "normal" }
    ]
  },
  "location": {
    "lat": -24.4798,
    "lon": 15.2281,
    "heading_deg": 118.4,
    "speed_mps": 1.2,
    "distance_to_camp_m": 2840,
    "on_route": true
  },
  "devices": { "total": 7, "online": 5, "degraded": 1, "offline": 1 },
  "alerts": {
    "active_count": 4,
    "critical_count": 2,
    "latest": [
      { "id": "alert-0008", "severity": "warning", "title": "Snake detected near the camp", "triggered_at": "2026-12-03T10:13:40Z" },
      { "id": "alert-0007", "severity": "critical", "title": "Heart rate above safe threshold", "triggered_at": "2026-12-03T10:12:30Z" }
    ]
  },
  "vigilance": {
    "level": "elevated",
    "last_checkin_at": "2026-12-03T09:45:00Z",
    "minutes_since_checkin": 30,
    "next_checkin_due_at": "2026-12-03T10:45:00Z",
    "responsiveness": "slow"
  },
  "robots": {
    "total": 2,
    "mule": { "id": "dev-robot-01", "mode": "follow", "battery_percent": 31, "rescue_available": true },
    "patrol": { "id": "dev-robot-02", "mode": "perimeter_patrol", "battery_percent": 72 }
  },
  "hq": {
    "last_report_at": "2026-12-03T10:00:00Z",
    "last_report_status": "sent",
    "next_due_at": "2026-12-03T11:00:00Z"
  },
  "camp": {
    "water": { "reserve_percent": 62, "days_remaining": 5, "status": "nominal" },
    "energy": { "battery_percent": 74, "solar_output_w": 640, "status": "nominal" },
    "status": "nominal"
  },
  "mission": {
    "id": "mission-01",
    "name": "Namib traverse — leg 2",
    "progress": 38,
    "tasks": { "open": 3, "in_progress": 1, "completed": 9, "overdue": 1 },
    "next_task": { "id": "task-03", "title": "Repair solar array cable", "due_at": "2026-12-03T16:00:00Z" }
  },
  "checklists": { "in_progress": 1, "completed": 2 }
}
```

**Notes**

- `metrics` arrays are trimmed for the dashboard. Full detail lives in the module endpoints.
- Empty collections are `[]`, never `null`.

**Status codes:** `200`, `503`.

---

## 5. Environment

Metric names: `air_temperature` (°C), `feels_like` (°C), `humidity` (%), `pressure` (hPa),
`wind_speed` (m/s), `wind_direction` (deg), `wind_gust` (m/s), `uv_index` (index),
`dust_concentration` (µg/m³), `solar_irradiance` (W/m²).

### 5.1 `GET /environment/current`

**Query params:** none.

**Response `200`**

```json
{
  "timestamp": "2026-12-03T10:15:00Z",
  "location": { "lat": -24.4798, "lon": 15.2281, "description": "camp_center" },
  "source_device_id": "dev-ws-01",
  "condition": "sunny_dusty",
  "summary": "Hot and dry, strong crosswind",
  "overall_status": "warning",
  "measurements": [
    { "metric": "air_temperature", "value": 41.5, "unit": "°C", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" },
    { "metric": "feels_like", "value": 44.2, "unit": "°C", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" },
    { "metric": "humidity", "value": 12, "unit": "%", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "low" },
    { "metric": "pressure", "value": 1009.3, "unit": "hPa", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "normal" },
    { "metric": "wind_speed", "value": 18.4, "unit": "m/s", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" },
    { "metric": "wind_gust", "value": 24.1, "unit": "m/s", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" },
    { "metric": "wind_direction", "value": 205, "unit": "deg", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "normal" },
    { "metric": "uv_index", "value": 11, "unit": "index", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "critical_high" },
    { "metric": "dust_concentration", "value": 180, "unit": "µg/m³", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" },
    { "metric": "solar_irradiance", "value": 940, "unit": "W/m²", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "normal" }
  ]
}
```

`condition` enum: `sunny`, `sunny_dusty`, `overcast`, `dust_storm`, `sandstorm`, `night_clear`, `fog`, `rain`.

This snapshot is **live**: the simulator rewrites it every 5 s from the current weather state.

### 5.2 `GET /environment/history`

**Live.** Reads the `env_samples` time series the engine appends every tick; the seeded demo curve is
returned only before the engine has produced its first sample.

**Query params**

| Param | Type | Default | Description |
|---|---|---|---|
| `from` | ISO 8601 | now − 6h | Start of range |
| `to` | ISO 8601 | now | End of range |
| `metrics` | csv | all | e.g. `air_temperature,humidity` |
| `interval` | string | `auto` | Bucket width: `1m`, `5m`, `15m`, `1h`, `1d`, `auto` (≈60 points over the range) |
| `limit` | int | 50 | Max points returned |
| `offset` | int | 0 | |

**Downsampling.** Samples are aggregated per bucket using the **mean** of each metric; the bucket timestamp is
the start of the bucket. This means `?interval=1h` over a 6 h range returns 6 points, whatever the tick rate.
Counts (`satellites`) are rounded to integers.

**Response `200`**

```json
{
  "from": "2026-12-03T04:15:00Z",
  "to": "2026-12-03T10:15:00Z",
  "interval": "1h",
  "metrics": ["air_temperature", "humidity"],
  "units": { "air_temperature": "°C", "humidity": "%" },
  "items": [
    { "timestamp": "2026-12-03T09:15:00Z", "values": { "air_temperature": 36.1, "humidity": 16 } },
    { "timestamp": "2026-12-03T10:15:00Z", "values": { "air_temperature": 41.5, "humidity": 12 } }
  ],
  "total": 7,
  "limit": 50,
  "offset": 0
}
```

Each item carries exactly the keys listed in `metrics`; the unit of every column is resolved once via `units`.

**Status codes:** `200`, `400` (invalid `from`/`to`/`interval`).

### 5.3 `GET /environment/forecast`

**Generated live** from the simulator's current state and the active scenario — it is not a stored file.
Switching to `storm` or raising `POST /system/heat` immediately changes the outlook.

**Query params:** `hours` (int, default `24`, max `72`).

**Response `200`**

```json
{
  "generated_at": "2026-12-03T10:15:00Z",
  "hours": 24,
  "source": "simulation",
  "confidence": "low",
  "basis": { "heat_offset_c": 4.0, "storm_intensity": 0.7, "wind_speed_mps": 26.4 },
  "items": [
    {
      "timestamp": "2026-12-03T12:00:00Z",
      "condition": "dust_storm",
      "air_temperature": 40.1,
      "humidity": 11.4,
      "wind_speed": 24.3,
      "wind_gust": 32.8,
      "dust_concentration": 780,
      "uv_index": 9.4
    }
  ],
  "total": 24,
  "limit": 24,
  "offset": 0
}
```

---

## 6. Health

Metrics: `heart_rate` (bpm), `spo2` (% SpO2), `body_temperature` (°C), `respiration_rate` (breaths/min),
`hrv` (ms), `hydration` (%), `fatigue_index` (index 0–100).

> Mock values are plausible demonstration data, **not** medical-grade measurements.

### 6.1 `GET /health/current`

**Response `200`**

```json
{
  "timestamp": "2026-12-03T10:15:00Z",
  "source_device_id": "dev-hm-01",
  "level": "elevated",
  "activity": "walking",
  "measurements": [
    { "metric": "heart_rate", "value": 158, "unit": "bpm", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" },
    { "metric": "spo2", "value": 96, "unit": "% SpO2", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "normal" },
    { "metric": "body_temperature", "value": 38.1, "unit": "°C", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" },
    { "metric": "respiration_rate", "value": 24, "unit": "breaths/min", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" },
    { "metric": "hrv", "value": 22, "unit": "ms", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "low" },
    { "metric": "hydration", "value": 68, "unit": "%", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "low" },
    { "metric": "fatigue_index", "value": 54, "unit": "index", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "high" }
  ]
}
```

`activity` enum: `resting`, `walking`, `heavy_lifting`, `driving`, `sleeping`, `unknown`.

### 6.2 `GET /health/history`

**Query params:** `from`, `to`, `metrics`, `interval`, `limit`, `offset` — same semantics as
`/environment/history`. Response shape identical (`items[].timestamp` + `items[].values` + `units`).

```json
{
  "from": "2026-12-03T04:15:00Z",
  "to": "2026-12-03T10:15:00Z",
  "interval": "1h",
  "metrics": ["heart_rate", "spo2"],
  "units": { "heart_rate": "bpm", "spo2": "% SpO2" },
  "items": [
    { "timestamp": "2026-12-03T09:15:00Z", "values": { "heart_rate": 118, "spo2": 97 } },
    { "timestamp": "2026-12-03T10:15:00Z", "values": { "heart_rate": 158, "spo2": 96 } }
  ],
  "total": 7,
  "limit": 50,
  "offset": 0
}
```

### 6.3 `GET /health/activity`

**Query params:** `from` (default today 00:00Z), `to` (default now), `bucket` (`15m`, `1h`, `1d`, default `1h`).

**Response `200`**

```json
{
  "from": "2026-12-03T00:00:00Z",
  "to": "2026-12-03T10:15:00Z",
  "bucket": "1h",
  "items": [
    {
      "from": "2026-12-03T09:00:00Z",
      "to": "2026-12-03T10:00:00Z",
      "dominant_activity": "walking",
      "active_minutes": 47,
      "steps": 3120,
      "calories": 290,
      "avg_heart_rate": 132,
      "max_heart_rate": 151,
      "rest_minutes": 13
    }
  ],
  "total": 10,
  "limit": 50,
  "offset": 0
}
```

### 6.4 `GET /health/status`

Aggregated judgement used for the health banner and the dashboard tile.

**Response `200`**

```json
{
  "timestamp": "2026-12-03T10:15:00Z",
  "level": "elevated",
  "summary": "Heart rate and body temperature are above the safe range for this activity.",
  "flags": [
    { "metric": "heart_rate", "status": "high", "value": 158, "unit": "bpm", "since": "2026-12-03T10:12:30Z", "threshold": 150 },
    { "metric": "body_temperature", "status": "high", "value": 38.1, "unit": "°C", "since": "2026-12-03T09:58:00Z", "threshold": 37.8 }
  ],
  "recommendations": [
    "Stop and rest in the shade for 10 minutes.",
    "Drink 500 ml of water.",
    "Re-check vitals after 10 minutes."
  ],
  "related_alert_ids": ["alert-0007"]
}
```

`level` enum: `nominal`, `elevated`, `high_risk`, `critical`.

### 6.5 `GET /health/vigilance`

Remote life assistance ("télé-assistance vie"): is the explorer still active, conscious, dynamic and responsive?
This is the payload forwarded to Star Command HQ. It is derived from check-ins, movement and reactivity, and
drives the alert when the explorer stops responding.

**Query params:** none.

**Response `200`**

```json
{
  "timestamp": "2026-12-03T10:15:00Z",
  "level": "elevated",
  "consciousness_confirmed": true,
  "last_checkin_at": "2026-12-03T09:45:00Z",
  "minutes_since_checkin": 30,
  "checkin_interval_minutes": 60,
  "last_movement_at": "2026-12-03T10:14:30Z",
  "minutes_since_movement": 1,
  "response_time_ms": 4200,
  "responsiveness": "slow",
  "activity_level": "walking",
  "summary": "Explorer confirmed OK 30 minutes ago but reaction time is above the safe threshold.",
  "escalation": {
    "next_checkin_due_at": "2026-12-03T10:45:00Z",
    "auto_alert_after_minutes": 90,
    "hq_notified": false
  }
}
```

`responsiveness` enum: `prompt`, `slow`, `no_response`. `level` enum: `nominal`, `elevated`, `high_risk`, `critical`.

### 6.6 `POST /health/checkins`

Records an explicit "I am OK" acknowledgement from the explorer; resets the vigilance timer.

**Request body**

```json
{ "kind": "ok", "note": "Reached the ridge, all good." }
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `kind` | enum | yes | `ok`, `help` |
| `note` | string \| null | no | ≤ 2000 chars |

**Response `201`**

```json
{
  "id": "checkin-0042",
  "kind": "ok",
  "at": "2026-12-03T10:16:02Z",
  "note": "Reached the ridge, all good.",
  "vigilance": {
    "level": "nominal",
    "minutes_since_checkin": 0,
    "next_checkin_due_at": "2026-12-03T11:16:02Z"
  }
}
```

**Status codes:** `201`, `400` (invalid `kind`).

---

## 7. Location

### 7.1 `GET /location/current`

**Response `200`**

```json
{
  "timestamp": "2026-12-03T10:15:00Z",
  "source_device_id": "dev-gps-01",
  "position": { "lat": -24.74169, "lon": 15.369191, "altitude_m": 612.4 },
  "accuracy_m": 4.2,
  "heading_deg": 118.4,
  "speed_mps": 1.2,
  "fix": "3d",
  "satellites": 9,
  "distance_to_camp_m": 2840,
  "bearing_to_camp_deg": 301,
  "on_route": true,
  "off_route_distance_m": 0
}
```

`fix` enum: `none`, `2d`, `3d`, `dgps`.

### 7.2 `GET /location/history`

**Query params:** `from` (default now − 3h), `to`, `limit`, `offset`.

**Response `200`**

```json
{
  "from": "2026-12-03T07:15:00Z",
  "to": "2026-12-03T10:15:00Z",
  "items": [
    { "lat": -24.4802, "lon": 15.2271, "altitude_m": 610.8, "timestamp": "2026-12-03T10:14:30Z", "speed_mps": 1.1, "heading_deg": 117.0 }
  ],
  "total": 1,
  "limit": 50,
  "offset": 0
}
```

### 7.3 `GET /location/route`

Planned route with waypoints and progress, used by the map page.

**Response `200`**

```json
{
  "route_id": "route-01",
  "name": "Day 4 traverse",
  "status": "active",
  "started_at": "2026-12-03T06:00:00Z",
  "total_distance_m": 14200,
  "completed_distance_m": 8740,
  "progress_percent": 62,
  "current_leg_index": 2,
  "legs": [
    {
      "index": 2,
      "name": "Camp → ridge waypoint",
      "status": "active",
      "waypoints": [
        { "id": "wp-04", "name": "Ridge", "lat": -24.4798, "lon": 15.2281, "reached": false, "eta": "2026-12-03T11:20:00Z" }
      ]
    }
  ],
  "waypoints": [
    { "id": "wp-03", "name": "Camp", "lat": -24.4655, "lon": 15.2013, "reached": true, "reached_at": "2026-12-03T06:00:00Z" },
    { "id": "wp-04", "name": "Ridge", "lat": -24.4798, "lon": 15.2281, "reached": false, "reached_at": null }
  ]
}
```

Route `status` enum: `planned`, `active`, `completed`, `aborted`. Leg `status` enum same.

---

## 8. Devices

### 8.1 `GET /devices`

Single technical inventory: sensors, camp systems **and the assistant robots**.
Robot records are merged in, so the frontend has one device screen. Assistant robots additionally carry
`role`, `mode`, `following_explorer`, `distance_to_explorer_m`, `cargo`, `distance_to_camp_m` and `position`.

**Query params**

| Param | Type | Default | Description |
|---|---|---|---|
| `type` | csv | all | `weather_station`, `health_monitor`, `gps_tracker`, `assistant_robot`, `camp_system`, `equipment` |
| `status` | csv | all | `online`, `degraded`, `offline`, `maintenance` |
| `role` | csv | all | Restrict to robots by role: `transport_mule`, `patrol`, `recon_drone` |
| `limit` / `offset` | int | 50 / 0 | |

**Response `200`** — see `Device` model (§3.2)

```json
{
  "items": [
    {
      "id": "dev-ws-01",
      "name": "Camp Weather Station",
      "type": "weather_station",
      "model": "MockStation v1",
      "location": { "lat": -24.4798, "lon": 15.2281, "description": "camp_center" },
      "status": "online",
      "battery": { "level": 87, "unit": "%", "charging": false },
      "connection": "connected",
      "firmware": "1.4.2-mock",
      "last_seen": "2026-12-03T10:14:52Z",
      "registered_at": "2026-11-28T09:00:00Z"
    },
    {
      "id": "dev-robot-01",
      "name": "Assistant Robot Atlas",
      "type": "assistant_robot",
      "model": "MockRover v1",
      "location": { "lat": -24.4801, "lon": 15.2275, "description": "yard" },
      "status": "degraded",
      "battery": { "level": 31, "unit": "%", "charging": true },
      "connection": "weak",
      "firmware": "0.9.0-mock",
      "last_seen": "2026-12-03T10:14:47Z",
      "registered_at": "2026-11-28T09:10:00Z"
    }
  ],
  "total": 6,
  "limit": 50,
  "offset": 0
}
```

### 8.2 `GET /devices/{device_id}/status`

Lightweight polling endpoint for the devices page.

**Response `200`**

```json
{
  "device_id": "dev-robot-01",
  "status": "degraded",
  "connection": "weak",
  "battery": { "level": 31, "unit": "%", "charging": true },
  "signal_strength_dbm": -78,
  "uptime_seconds": 34120,
  "last_seen": "2026-12-03T10:14:47Z",
  "issues": [
    { "code": "motor_overheat", "severity": "warning", "message": "Left wheel motor temperature above limit.", "since": "2026-12-03T09:40:00Z" }
  ]
}
```

### 8.3 `GET /devices/{device_id}/telemetry`

**Query params:** `metrics` (csv, default all), `from`, `to`, `interval`, `limit`, `offset`.

**Live sources.** Three devices are backed by a simulator stream and return real samples: `dev-ws-01`
(environment), `dev-hm-01` (health), `dev-gps-01` (location). Devices without a stream (`dev-camp-*`,
`dev-robot-*`) keep the seeded demo telemetry.

**Response `200`**

```json
{
  "device_id": "dev-ws-01",
  "from": "2026-12-03T09:15:00Z",
  "to": "2026-12-03T10:15:00Z",
  "interval": "15m",
  "items": [
    {
      "timestamp": "2026-12-03T10:00:00Z",
      "values": { "air_temperature": 40.2, "humidity": 13, "wind_speed": 17.1 }
    }
  ],
  "units": { "air_temperature": "°C", "humidity": "%", "wind_speed": "m/s" },
  "total": 1,
  "limit": 50,
  "offset": 0
}
```

Same history shape as environment/health so one frontend chart component serves all modules.

**Status codes:** `200`, `404` (unknown device), `400`.

---

## 9. Robots

Robots are devices: list and inspect them through `GET /devices` (with `type=assistant_robot` or
`role=transport_mule`). This module keeps only what is robot-specific — the position trail and the
life-saving auto-return.

The expedition carries two kinds of assistant robots: a **transport mule** following the explorer with the cargo,
and **patrol robots** circling the camp with specific sensors (wildlife detection, perimeter). The mule's
auto-return to camp or to the helipad is the life-saving function named in the subject.

### 9.1 `GET /robots/{robot_id}/position`

Trail of one robot, written by the simulator **every 10 s** (same cadence as the explorer's
`/location/history`). Each robot has its own series; `subject` is the robot ID.

**Query params:** `from`, `to`, `limit` (default 200), `offset`.

```json
{
  "from": "2026-12-03T22:20:00Z",
  "to": "2026-12-03T22:52:51Z",
  "items": [
    {
      "timestamp": "2026-12-03T22:52:41Z",
      "lat": -24.727554,
      "lon": 15.342735,
      "altitude_m": 611.0,
      "heading_deg": 118.5,
      "distance_to_camp_m": 39,
      "battery_percent": 85.7
    }
  ],
  "total": 6,
  "limit": 200,
  "offset": 0
}
```

**Status codes:** `200`, `404`.

### 9.2 `GET /robots/{robot_id}/rescue`

Current state of the auto-return function, polled by the safety screen.

```json
{
  "robot_id": "dev-robot-01",
  "available": true,
  "armed": false,
  "state": "idle",
  "target": null,
  "eta": null,
  "distance_to_target_m": null,
  "last_ordered_at": null,
  "summary": "Auto-return ready. Mule can carry the explorer back to camp or to the helipad."
}
```

`state` enum: `idle`, `requested`, `returning`, `arrived`, `failed`. `target` enum: `camp`, `helipad`, `null`.

**Status codes:** `200`, `404`.

### 9.3 `POST /robots/{robot_id}/rescue`

Orders the mule to bring the explorer back. Returns `202` — the return is asynchronous.

**Request body**

```json
{ "target": "helipad", "reason": "Heatstroke symptoms, cannot walk back." }
```

| Field | Type | Required |
|---|---|---|
| `target` | enum `camp` \| `helipad` | yes |
| `reason` | string \| null | no |

**Response `202`**

```json
{
  "robot_id": "dev-robot-01",
  "available": true,
  "armed": true,
  "state": "requested",
  "target": "helipad",
  "eta": "2026-12-03T10:40:00Z",
  "distance_to_target_m": 2840,
  "last_ordered_at": "2026-12-03T10:16:02Z",
  "summary": "Return to helipad requested."
}
```

**Status codes:** `202`, `400` (unsupported target), `404`, `409` (rescue already in progress or robot unavailable).

---

## 9A. Map

One call returns every layer the map page must draw. Pins share a `kind` so the frontend can style them
generically: `habitat`, `infrastructure`, `helipad`, `robot`, `explorer`, `waypoint`, `alert`.

### 9A.1 `GET /map`

Everything the map page draws, in one call: points of interest, robots, explorer, planned route and active
alerts. **Every coordinate is read live from the store**, so the response reflects whatever the simulator last
wrote. Fixed POIs come from `camp/infrastructure`, so a status change or a new POI appears automatically.

Every pin shares `id`, `name`, `kind`, `lat`, `lon`; the remaining fields are kind-specific.

**Query params:** none.

**Response `200`**

```json
{
  "center": { "lat": -24.727390, "lon": 15.342391, "zoom": 13 },
  "bounds": { "north": -24.715000, "south": -24.747000, "east": 15.373000, "west": 15.336000 },
  "tiles": { "provider": "osm", "attribution": "© OpenStreetMap contributors" },
  "layers": ["habitat", "infrastructure", "robots", "explorer", "route", "alerts"],
  "counts": {
    "habitat": 2, "infrastructure": 7, "helipad": 1, "robots": 2,
    "explorer": 1, "waypoints": 5, "alerts": 4, "moving_alerts": 1
  },
  "habitat": [
    { "id": "infra-08", "name": "Habitat", "kind": "habitat", "lat": -24.727390, "lon": 15.342391,
      "type": "shelter", "status": "online", "description": "habitat", "distance_to_camp_m": 0 }
  ],
  "infrastructure": [
    { "id": "infra-09", "name": "Water station", "kind": "infrastructure", "lat": -24.727150, "lon": 15.342800,
      "type": "water_pump", "status": "online", "description": "water_station", "distance_to_camp_m": 38 },
    { "id": "infra-01", "name": "Solar array A", "kind": "infrastructure", "lat": -24.727090, "lon": 15.342691,
      "type": "solar_array", "status": "online", "description": "south_rack", "distance_to_camp_m": 44 }
  ],
  "helipad": [
    { "id": "infra-07", "name": "Helisurface", "kind": "helipad", "lat": -24.732090, "lon": 15.340891,
      "type": "helipad", "status": "online", "description": "helipad", "distance_to_camp_m": 540 }
  ],
  "robots": [
    { "id": "dev-robot-01", "name": "Transport mule QrX16", "kind": "robot",
      "lat": -24.727566, "lon": 15.342762,
      "role": "transport_mule", "status": "degraded", "mode": "follow", "heading_deg": 118.5,
      "battery_percent": 83.5, "distance_to_camp_m": 41, "following_explorer": true,
      "last_seen": "2026-12-03T23:02:40Z" },
    { "id": "dev-robot-02", "name": "Perimeter patrol CH2019", "kind": "robot",
      "lat": -24.727100, "lon": 15.342980,
      "role": "patrol", "status": "online", "mode": "perimeter_patrol", "heading_deg": 62.0,
      "battery_percent": 71.2, "distance_to_camp_m": 66, "following_explorer": false,
      "last_seen": "2026-12-03T23:02:40Z" }
  ],
  "explorer": {
    "id": "explorer", "name": "Explorer", "kind": "explorer",
    "lat": -24.727568, "lon": 15.342749, "heading_deg": 118.5, "speed_mps": 1.05,
    "accuracy_m": 4.3, "altitude_m": 607.6, "fix": "3d", "satellites": 9,
    "distance_to_camp_m": 41, "on_route": true, "timestamp": "2026-12-03T23:02:40Z"
  },
  "route": {
    "id": "route-01", "name": "Day 4 traverse", "status": "active",
    "progress_percent": 1, "completed_distance_m": 41, "total_distance_m": 6169,
    "polyline": [
      [15.342391, -24.727390], [15.355191, -24.733690], [15.364091, -24.738790],
      [15.368191, -24.742090], [15.342391, -24.727390]
    ],
    "waypoints": [
      { "id": "wp-01", "name": "Base Camp", "kind": "waypoint", "lat": -24.727390, "lon": 15.342391,
        "reached": true, "reached_at": "2026-12-03T06:00:00Z" }
    ]
  },
  "alerts": [
    { "id": "alert-0009", "name": "Dangerous wind gusts", "kind": "alert",
      "lat": -24.799509, "lon": 15.305185,
      "category": "environment", "severity": "critical", "status": "active",
      "message": "Storm cell 8700 m from camp, gust 34.0 m/s.",
      "accuracy_m": 2500, "description": "storm cell center", "distance_to_camp_m": 8700,
      "triggered_at": "2026-12-03T23:03:12Z", "updated_at": "2026-12-03T23:04:42Z",
      "moving": true,
      "track": [
        { "at": "2026-12-03T23:03:12Z", "lat": -24.800284, "lon": 15.304929 },
        { "at": "2026-12-03T23:04:42Z", "lat": -24.799509, "lon": 15.305185 }
      ] }
  ],
  "generated_at": "2026-12-03T23:02:40Z"
}
```

**Notes**

- `route.polyline` is GeoJSON-ordered `[lon, lat]` pairs, ready to hand to Leaflet/MapLibre. Pins use
  `lat`/`lon` keys for readability.
- Alerts with a `track` are the **moving** ones (storm cell, wildlife). `moving: false` and an empty `track`
  mean a static event such as the water reserve.
- `counts` exists so the legend can render without iterating every layer.
- Explorer and robot **trails** are deliberately not included; use `GET /location/history` and
  `GET /robots/{robot_id}/position` when a track layer is enabled.

### 9A.2 `GET /map/contacts`

**Query params:** `role` (csv: `mission_control`, `air_support`, `logistics`), `limit`, `offset`.

```json
{
  "items": [
    { "id": "contact-hq", "name": "Star Command HQ", "role": "mission_control", "organisation": "I.D.E.E.",
      "channel": "hf_radio", "frequency": "14.290 MHz",
      "position": { "lat": -22.559400, "lon": 17.083200, "altitude_m": 1700, "description": "Windhoek, Namibia" },
      "status": "reachable", "last_contact_at": "2026-12-03T10:00:04Z", "notes": "Hourly status report at :00." }
  ],
  "total": 3,
  "limit": 50,
  "offset": 0
}
```

`status` enum: `reachable`, `standby`, `unreachable`.

---

## 10. Alerts

### 10.1 `GET /alerts`

**Query params**

| Param | Type | Default | Description |
|---|---|---|---|
| `severity` | csv | all | `info`, `warning`, `critical` |
| `status` | csv | all | `active`, `acknowledged`, `resolved` |
| `category` | csv | all | `environment`, `health`, `location`, `device`, `camp`, `mission`, `wildlife`, `security` |
| `from` / `to` | ISO 8601 | — | Filter on `triggered_at` |
| `limit` / `offset` | int | 50 / 0 | |
| `order` | string | `-triggered_at` | `triggered_at` or `-triggered_at` |

**Response `200`**

```json
{
  "items": [
    {
      "id": "alert-0008",
      "category": "wildlife",
      "severity": "warning",
      "status": "active",
      "title": "Snake detected near the camp",
      "message": "Perimeter patrol detected a snake 42 m from the shelter, moving north.",
      "source": { "type": "robot", "id": "dev-robot-02", "name": "Perimeter patrol CH2019" },
      "position": { "lat": -24.727012, "lon": 15.342391, "accuracy_m": 6.0, "description": "42 m north of the shelter" },
      "triggered_at": "2026-12-03T10:13:30Z",
      "acknowledged": { "at": null, "by": null, "note": null },
      "resolved_at": null,
      "data": { "species": "snake", "distance_m": 42, "bearing_deg": 12 }
    },
    {
      "id": "alert-0007",
      "category": "health",
      "severity": "critical",
      "status": "active",
      "title": "Heart rate above safe threshold",
      "message": "Heart rate has stayed above 158 bpm for 4 minutes.",
      "source": { "type": "device", "id": "dev-hm-01", "name": "Health Monitor" },
      "position": { "lat": -24.738790, "lon": 15.364091, "accuracy_m": 4.5, "description": "dune shoulder, explorer position" },
      "triggered_at": "2026-12-03T10:12:30Z",
      "acknowledged": { "at": null, "by": null, "note": null },
      "resolved_at": null,
      "data": { "heart_rate": 158, "unit": "bpm" }
    },
    {
      "id": "alert-0006",
      "category": "environment",
      "severity": "warning",
      "status": "acknowledged",
      "title": "Strong crosswind",
      "message": "Wind gust above 22 m/s on the northern ridge.",
      "source": { "type": "device", "id": "dev-ws-01", "name": "Camp Weather Station" },
      "position": { "lat": -24.742090, "lon": 15.368191, "accuracy_m": 8.0, "description": "ridge waypoint" },
      "triggered_at": "2026-12-03T08:40:00Z",
      "acknowledged": { "at": "2026-12-03T08:44:12Z", "by": "explorer", "note": "Noted, secured the tarp." },
      "resolved_at": null,
      "data": { "wind_gust": 22.6, "unit": "m/s" }
    }
  ],
  "total": 3,
  "limit": 50,
  "offset": 0
}
```

### 10.2 `GET /alerts/active`

Shortcut for the global banner and the badge counter. No pagination (max 20 items, most recent first).

**Response `200`**

```json
{
  "count": 4,
  "critical_count": 2,
  "items": [
    { "id": "alert-0008", "severity": "warning", "category": "wildlife", "status": "active", "title": "Snake detected near the camp", "position": { "lat": -24.727012, "lon": 15.342391 }, "triggered_at": "2026-12-03T10:13:40Z", "is_acknowledged": false },
    { "id": "alert-0007", "severity": "critical", "category": "health", "status": "active", "title": "Heart rate above safe threshold", "position": { "lat": -24.738790, "lon": 15.364091 }, "triggered_at": "2026-12-03T10:12:30Z", "is_acknowledged": false },
    { "id": "alert-0005", "severity": "info", "category": "camp", "status": "active", "title": "Water tank below 65%", "position": { "lat": -24.727390, "lon": 15.342391 }, "triggered_at": "2026-12-03T07:55:00Z", "is_acknowledged": false }
  ]
}
```

### 10.3 `PATCH /alerts/{alert_id}/acknowledge`

**Request body**

```json
{ "by": "explorer", "note": "Resting in the shade." }
```

Both fields optional; `by` defaults to `"explorer"`.

**Response `200`** — updated `Alert`

```json
{
  "id": "alert-0007",
  "category": "health",
  "severity": "critical",
  "status": "acknowledged",
  "title": "Heart rate above safe threshold",
  "message": "Heart rate has stayed above 158 bpm for 4 minutes.",
  "source": { "type": "device", "id": "dev-hm-01", "name": "Health Monitor" },
  "triggered_at": "2026-12-03T10:12:30Z",
  "acknowledged": { "at": "2026-12-03T10:16:02Z", "by": "explorer", "note": "Resting in the shade." },
  "resolved_at": null,
  "data": { "heart_rate": 158, "unit": "bpm" }
}
```

**Status codes:** `200`, `404`, `409` (already acknowledged/resolved).

> Acknowledging does **not** resolve an alert. Resolution comes from the source data (`resolved_at`) or the backend rules.

---

## 11. Camp infrastructure

### 11.1 `GET /camp/overview`

Used by the camp page header and the dashboard tile.

**Response `200`**

```json
{
  "timestamp": "2026-12-03T10:15:00Z",
  "name": "Base Camp Alpha",
  "location": { "lat": -24.4655, "lon": 15.2013, "description": "camp_center" },
  "status": "warning",
  "occupants": 2,
  "water": { "reserve_percent": 62, "days_remaining": 5, "status": "nominal" },
  "energy": { "battery_percent": 74, "solar_output_w": 640, "status": "nominal" },
  "infrastructure": { "total": 5, "online": 4, "degraded": 1, "offline": 0 },
  "equipment": { "total": 8, "ready": 6, "low_battery": 1, "faulty": 1 }
}
```

### 11.2 `GET /camp/water`

**Response `200`**

```json
{
  "timestamp": "2026-12-03T10:15:00Z",
  "source_device_id": "dev-camp-01",
  "tanks": [
    { "id": "tank-01", "name": "Main tank", "capacity": 200, "level": 124, "unit": "L", "percent": 62, "status": "nominal" },
    { "id": "tank-02", "name": "Jerrycans", "capacity": 60, "level": 24, "unit": "L", "percent": 40, "status": "low" }
  ],
  "total_reserve_l": 148,
  "daily_consumption_l": 28,
  "days_remaining": 5,
  "quality": { "potable": true, "tds_ppm": 340, "status": "ok" },
  "status": "low"
}
```

### 11.3 `GET /camp/energy`

**Response `200`**

```json
{
  "timestamp": "2026-12-03T10:15:00Z",
  "source_device_id": "dev-camp-02",
  "battery": { "capacity_wh": 4800, "level_wh": 3552, "percent": 74, "status": "nominal" },
  "solar": { "output_w": 640, "daily_yield_wh": 3820, "array_efficiency_percent": 71, "status": "nominal" },
  "wind": { "output_w": 180, "daily_yield_wh": 1240, "rotor_rpm": 96, "wind_speed_mps": 9.4, "status": "nominal" },
  "production_total_w": 820,
  "consumption": { "current_w": 410, "daily_use_wh": 2960 },
  "autonomy_hours": 8.6,
  "alerts": [],
  "status": "nominal"
}
```

Electricity comes from both the **solar arrays and the wind turbines** named in the subject, hence separate
`solar` and `wind` blocks: the frontend can show one tile per source without parsing a mixed list.
`wind.status` uses the same enum as `solar.status`: `nominal`, `low`, `high`, `offline`.

### 11.4 `GET /camp/infrastructure`

**Response `200`** — paginated

```json
{
  "items": [
    {
      "id": "infra-01",
      "name": "Solar array B",
      "type": "solar_array",
      "status": "degraded",
      "location": { "lat": -24.4651, "lon": 15.2018, "description": "north_rack" },
      "metrics": [
        { "metric": "output", "value": 240, "unit": "W", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "low" }
      ],
      "issues": [
        { "code": "damaged_connector", "severity": "warning", "message": "MC4 connector damaged.", "since": "2026-12-03T09:30:00Z" }
      ],
      "last_inspection": "2026-12-02T17:00:00Z"
    },
    {
      "id": "infra-02",
      "name": "Satellite uplink",
      "type": "communication",
      "status": "online",
      "location": { "lat": -24.4655, "lon": 15.2013, "description": "camp_center" },
      "metrics": [
        { "metric": "signal_strength", "value": -64, "unit": "dBm", "timestamp": "2026-12-03T10:15:00Z", "quality": "ok", "status": "normal" }
      ],
      "issues": [],
      "last_inspection": "2026-12-01T12:00:00Z"
    }
  ],
  "total": 5,
  "limit": 50,
  "offset": 0
}
```

`type` enum: `solar_array`, `wind_turbine`, `water_pump`, `generator`, `communication`, `shelter`, `sensor_mast`,
`helipad`.

### 11.5 `GET /camp/equipment`

**Query params:** `status` (csv: `ready`, `low_battery`, `faulty`, `in_use`), `limit`, `offset`.

**Response `200`**

```json
{
  "items": [
    {
      "id": "eq-radio-01",
      "name": "Satellite phone",
      "category": "communication",
      "status": "ready",
      "battery": { "level": 82, "unit": "%", "charging": false },
      "quantity": 1,
      "assigned_to": "camp",
      "last_checked": "2026-12-03T08:00:00Z"
    },
    {
      "id": "eq-drone-01",
      "name": "Survey drone",
      "category": "recon",
      "status": "low_battery",
      "battery": { "level": 18, "unit": "%", "charging": true },
      "quantity": 1,
      "assigned_to": "camp",
      "last_checked": "2026-12-03T09:15:00Z"
    }
  ],
  "total": 8,
  "limit": 50,
  "offset": 0
}
```

### 11.6 `GET /camp/equipment/readiness`

Answers the subject's question directly: *"do I have everything I need for the sortie, and is it operational?"*
Checks the items required for the given sortie instead of listing the whole inventory.

**Query params**

| Param | Type | Default | Description |
|---|---|---|---|
| `sortie` | enum | `short` | `short` (a few hours on foot), `long` (multi-day with the mule), `emergency` |

**Response `200`**

```json
{
  "sortie": "long",
  "ready": false,
  "summary": "2 blocking issues before departure.",
  "checked_at": "2026-12-03T10:15:00Z",
  "required_items": 7,
  "ready_items": 5,
  "checks": [
    { "id": "eq-radio-01", "name": "Satellite phone", "required": true, "ok": true, "battery": { "level": 82, "unit": "%" }, "issue": null },
    { "id": "eq-beacon-01", "name": "Emergency beacon", "required": true, "ok": false, "battery": { "level": 71, "unit": "%" }, "issue": "Self-test failed." },
    { "id": "eq-radio-02", "name": "VHF handheld radio", "required": true, "ok": false, "battery": { "level": 12, "unit": "%" }, "issue": "Battery below 50%." },
    { "id": "eq-kit-01", "name": "First aid kit", "required": true, "ok": true, "battery": null, "issue": null }
  ],
  "blocking": ["eq-beacon-01", "eq-radio-02"],
  "warnings": ["eq-drone-01"]
}
```

`ready` is `true` only when every `required` item is `ok`. `blocking` lists the failing required items;
`warnings` lists non-required items that would be missed.

---

## 12. Missions and tasks

### 12.1 `GET /missions/current`

**Response `200`**

```json
{
  "id": "mission-01",
  "name": "Namib traverse — leg 2",
  "description": "Cross the dune field and reach the ridge waypoint.",
  "status": "active",
  "started_at": "2026-12-03T06:00:00Z",
  "ends_at": "2026-12-03T18:00:00Z",
  "progress": 38,
  "explorer": { "id": "exp-01", "name": "Explorer" },
  "route_id": "route-01",
  "tasks": { "total": 13, "open": 3, "in_progress": 1, "completed": 9, "overdue": 1 },
  "objectives": [
    { "id": "obj-1", "title": "Reach ridge waypoint", "completed": false },
    { "id": "obj-2", "title": "Keep water consumption under 30 L", "completed": true }
  ]
}
```

Mission `status` enum: `planned`, `active`, `completed`, `aborted`.

### 12.2 `GET /missions/tasks`

There is **no detail endpoint**: each task carries its `history` array.

**Query params:** `status` (csv), `priority` (csv), `overdue` (bool), `limit`, `offset`.

**Response `200`**

```json
{
  "items": [
    {
      "id": "task-03",
      "mission_id": "mission-01",
      "title": "Repair solar array cable",
      "description": "Replace damaged MC4 connector on array B.",
      "status": "in_progress",
      "priority": "high",
      "assignee": "explorer",
      "progress": 40,
      "due_at": "2026-12-03T16:00:00Z",
      "created_at": "2026-12-02T18:20:00Z",
      "updated_at": "2026-12-03T09:45:00Z",
      "tags": ["maintenance", "energy"],
      "notes": "Cable run along the northern rack."
    }
  ],
  "total": 13,
  "limit": 50,
  "offset": 0
}
```

### 12.3 `PATCH /missions/tasks/{task_id}`

Partial update. All fields optional; only sent fields change.

**Request body**

```json
{ "status": "completed", "progress": 100, "notes": "Connector replaced." }
```

| Field | Type | Rules |
|---|---|---|
| `status` | enum | `pending`, `in_progress`, `blocked`, `completed`, `cancelled` |
| `priority` | enum | `low`, `medium`, `high`, `critical` |
| `progress` | int 0–100 | Forced to `100` when `status = completed` |
| `due_at` | ISO 8601 | |
| `notes` | string | Free text, ≤ 2000 chars |

**Response `200`** — updated task object (same shape as §12.3 without `history`).

**Status codes:** `200`, `400`, `404`, `409` (e.g. updating a `cancelled` task).

---

## 13. Star Command HQ

The subject's final challenge: forward the explorer's status to the **QG central (Star Command)** so HQ can verify
he is still performing, reacting, walking and running as fast as usual. Reports are periodic snapshots — the
frontend only needs `latest` for the "last transmission" chip, plus `POST` to force a manual report.

### 13.1 `GET /hq/reports`

**Query params:** `status` (csv: `queued`, `sent`, `failed`), `limit`, `offset`.

**Response `200`**

```json
{
  "items": [
    {
      "id": "report-0018",
      "status": "sent",
      "generated_at": "2026-12-03T10:00:00Z",
      "sent_at": "2026-12-03T10:00:04Z",
      "channel": "satellite",
      "health_level": "elevated",
      "vigilance_level": "nominal",
      "summary": "Explorer active, vitals elevated after a climb."
    }
  ],
  "total": 6,
  "limit": 50,
  "offset": 0
}
```

`status` enum: `queued`, `sent`, `failed`. `channel` enum: `satellite`, `hf_radio`, `beacon`.

### 13.2 `GET /hq/reports/latest`

Single object for the header chip. `404` when no report has ever been sent.

```json
{
  "id": "report-0018",
  "status": "sent",
  "generated_at": "2026-12-03T10:00:00Z",
  "sent_at": "2026-12-03T10:00:04Z",
  "channel": "satellite",
  "next_due_at": "2026-12-03T11:00:00Z",
  "minutes_until_due": 45,
  "health_level": "elevated",
  "vigilance_level": "nominal",
  "summary": "Explorer active, vitals elevated after a climb."
}
```

### 13.3 `POST /hq/reports`

Manual transmission. The backend assembles the payload from the current health / vigilance / location state;
the body only carries an optional note.

**Request body**

```json
{ "channel": "satellite", "note": "Requesting medical advice for heat symptoms." }
```

| Field | Type | Required |
|---|---|---|
| `channel` | enum | no, default `satellite` |
| `note` | string \| null | no |

**Response `202`**

```json
{
  "id": "report-0019",
  "status": "queued",
  "generated_at": "2026-12-03T10:16:02Z",
  "sent_at": null,
  "channel": "satellite",
  "next_due_at": "2026-12-03T11:16:02Z",
  "minutes_until_due": 60,
  "health_level": "elevated",
  "vigilance_level": "nominal",
  "summary": "Manual report queued. Requesting medical advice for heat symptoms."
}
```

**Status codes:** `202`, `400` (unknown channel).

---

## 14. Checklists

### 14.1 `GET /checklists`

There is **no detail endpoint**: every checklist in the list carries its full `items` array, so the UI can
render and toggle without a second call.

**Query params:** `type` (csv: `pre_departure`, `arrival`, `daily`, `emergency`), `status` (csv), `limit`, `offset`.

**Response `200`**

```json
{
  "items": [
    {
      "id": "cl-pre-departure",
      "type": "pre_departure",
      "title": "Pre-departure checks",
      "status": "in_progress",
      "progress": { "completed": 4, "total": 7 },
      "updated_at": "2026-12-03T08:10:00Z"
    }
  ],
  "total": 3,
  "limit": 50,
  "offset": 0
}
```

### 14.2 `PATCH /checklists/{checklist_id}/items/{item_id}`

**Request body**

```json
{ "done": true, "note": "Filled 6 jerrycans." }
```

| Field | Type | Required |
|---|---|---|
| `done` | bool | yes |
| `note` | string \| null | no |

**Response `200`** — the updated **item**, plus the parent checklist `progress` so the UI can refresh the bar
without a second call:

```json
{
  "item": {
    "id": "cl-pre-departure-4",
    "label": "Pack dust goggles",
    "done": true,
    "required": true,
    "done_at": "2026-12-03T10:17:41Z",
    "note": null
  },
  "checklist": {
    "id": "cl-pre-departure",
    "status": "in_progress",
    "progress": { "completed": 5, "total": 7 },
    "updated_at": "2026-12-03T10:17:41Z"
  }
}
```

**Status codes:** `200`, `400`, `404`.

---

## 15. System — simulation control (development only)

These endpoints drive the simulator. Without them the demo shows a plausible picture; with them the jury can
see the system react. The engine runs inside the API process, ticks every `tick_seconds` (5 s) and writes a GPS
sample every `gps_tick_seconds` (10 s). All data goes to MongoDB when `MONGO_URL` is set.

### 15.1 `GET /system/health`

```json
{
  "status": "ok",
  "simulation": "running",
  "scenario": "normal",
  "speed": 1.0,
  "tick_seconds": 5.0,
  "gps_tick_seconds": 10.0,
  "ticks": 412,
  "gps_samples": 206,
  "started_at": "2026-12-03T22:41:50Z",
  "updated_at": "2026-12-03T23:02:40Z",
  "engine_running": true,
  "tick_count": 412
}
```

### 15.2 `GET /system/scenario` / `POST /system/scenario`

`POST` body: `{ "scenario": "storm", "speed": 1.0 }` — scenario enum: `normal`, `heatstroke`, `storm`.
Returns `202` with the scenario state.

### 15.3 `PATCH /system/speed`

`PATCH` body: `{ "speed": 10 }` — 1× to 60×. Speed only changes how fast the simulated clock advances, never the
API cadence.

### 15.4 `POST /system/storm?intensity=0.8`

Pushes wind and dust immediately instead of waiting for the drift. `0` = clear, `1` = full dust storm.
The storm has a **centre** that moves downwind, which is the position the frontend pins on the map.

### 15.5 `POST /system/heat?offset_c=8`

Adds °C to the diurnal temperature curve (`-15` to `+20`).
