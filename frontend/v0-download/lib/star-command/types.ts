export type DataSource = 'simulated' | 'connected'

export interface SourcedResponse<T> {
  data: T
  source: DataSource
  fetchedAt: string
}

export type MissionState = 'in-camp' | 'on-raid' | 'heatstroke-risk' | 'emergency-return'

export interface EnvironmentReading {
  airTempC: number
  groundTempC: number
  humidityPct: number
  windKmh: number
  windDirection: string
  uvIndex: number
}

export interface MissionStatus {
  missionName: string
  explorer: string
  day: number
  totalDays: number
  state: MissionState
  connection: 'online' | 'degraded' | 'offline'
  lastSync: string
  location: string
  coordinates: string
  readinessPct: number
  environment: EnvironmentReading
}

export interface ActivityPoint {
  time: string
  steps: number
  heartRate: number
}

export interface VigilanceSnapshot {
  stepsToday: number
  stepsGoal: number
  responsivenessPct: number
  lastCheckIn: string
  checkInIntervalMin: number
  activityLevel: 'low' | 'moderate' | 'high'
  fatigueWarning: string | null
  inactivityMinutes: number
  status: 'nominal' | 'watch' | 'alert'
  activity: ActivityPoint[]
}

export type AlertSeverity = 'critical' | 'warning' | 'advisory'
export type AlertStatus = 'active' | 'acknowledged' | 'escalated'

export interface MissionAlert {
  id: string
  title: string
  description: string
  severity: AlertSeverity
  status: AlertStatus
  timestamp: string
  origin: string
  recommendedAction: string
  details: { label: string; value: string }[]
}

export type SubsystemStatus = 'nominal' | 'caution' | 'fault' | 'standby'

export interface Subsystem {
  id: string
  name: string
  kind: 'energy' | 'water' | 'habitat' | 'comms' | 'rover' | 'robot'
  status: SubsystemStatus
  levelPct: number | null
  levelLabel: string
  primaryMetric: string
  secondaryMetric: string
  trend: number[]
}

export type TimelineEventKind = 'sync' | 'check-in' | 'sensor' | 'system'

export interface TimelineEvent {
  id: string
  kind: TimelineEventKind
  title: string
  detail: string
  timestamp: string
}
