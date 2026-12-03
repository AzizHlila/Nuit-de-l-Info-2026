export type ScenarioId = 'baseline' | 'normal' | 'extreme-heat' | 'storm' | 'snake' | 'low-battery'
export type ActivatableScenario = Exclude<ScenarioId, 'baseline'>

export type ScenarioSeverity = 'nominal' | 'elevated' | 'high' | 'critical'

export interface ScenarioDef {
  id: ActivatableScenario
  code: string
  title: string
  shortLabel: string
  description: string
  effects: string[]
  severity: ScenarioSeverity
  requiresConfirm: boolean
}

export interface TelemetryPoint {
  time: string
  groundTempC: number
  airTempC: number
  humidityPct: number
  windKmh: number
  bodyTempC: number
  heatStressIdx: number
  activitySteps: number
  alertnessPct: number
}

export type TelemetryMetric = Exclude<keyof TelemetryPoint, 'time'>

export type LogEventType = 'environment' | 'physiological' | 'security' | 'equipment' | 'scenario' | 'sync'
export type LogSeverity = 'info' | 'advisory' | 'warning' | 'critical'
export type LogStatus = 'open' | 'acknowledged' | 'resolved' | 'logged'

export interface LogEvent {
  id: string
  timestamp: string
  type: LogEventType
  source: string
  description: string
  severity: LogSeverity
  status: LogStatus
}

export interface Ch2019Status {
  mode: string
  detection: 'clear' | 'reptile' | 'offline'
  distanceM: number | null
  bearing: string | null
  confidencePct: number | null
  batteryPct: number
}

export interface SimulationState {
  scenario: ScenarioId
  activatedAt: string | null
  clock: string
  link: 'online' | 'degraded' | 'offline'
  activeSensors: number
  totalSensors: number
  ch2019: Ch2019Status
}
