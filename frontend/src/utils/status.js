export const STATUS_STYLES = {
  nominal: {
    label: 'Nominal',
    text: 'text-safe',
    border: 'border-safe/40',
    tint: 'bg-safe/10',
    fill: 'bg-safe',
    dot: 'bg-safe',
  },
  warning: {
    label: 'Warning',
    text: 'text-warning',
    border: 'border-warning/40',
    tint: 'bg-warning/10',
    fill: 'bg-warning',
    dot: 'bg-warning',
  },
  critical: {
    label: 'Critical',
    text: 'text-critical',
    border: 'border-critical/40',
    tint: 'bg-critical/10',
    fill: 'bg-critical',
    dot: 'bg-critical',
  },
  info: {
    label: 'Info',
    text: 'text-info',
    border: 'border-info/40',
    tint: 'bg-info/10',
    fill: 'bg-info',
    dot: 'bg-info',
  },
  standby: {
    label: 'Standby',
    text: 'text-muted',
    border: 'border-border',
    tint: 'bg-panel',
    fill: 'bg-muted',
    dot: 'bg-muted',
  },
  offline: {
    label: 'Offline',
    text: 'text-muted',
    border: 'border-border',
    tint: 'bg-panel',
    fill: 'bg-muted',
    dot: 'bg-muted',
  },
}

export const SEVERITY_RANK = { critical: 0, warning: 1, info: 2, nominal: 3 }

export function worstStatus(statuses) {
  if (statuses.includes('critical')) return 'critical'
  if (statuses.includes('warning')) return 'warning'
  return 'nominal'
}

export const MISSION_STATUS_LABELS = {
  nominal: 'NOMINAL',
  warning: 'WATCH',
  critical: 'CRITICAL',
}

export const MISSION_STATE_META = {
  IN_CAMP: {
    label: 'In camp',
    status: 'nominal',
    activity: 'Resting',
  },
  ON_RAID: {
    label: 'On raid',
    status: 'info',
    activity: 'Traversing the dunes',
  },
  EMERGENCY_RETURN: {
    label: 'Emergency return',
    status: 'critical',
    activity: 'Returning to camp under HQ guidance',
  },
}

export const ESCALATION_LABELS = {
  none: 'Local only',
  'hq-notified': 'HQ notified',
  'hq-acknowledged': 'HQ acknowledged',
  'hq-escalated': 'HQ escalated',
}

export const PRIORITY_STYLES = {
  high: { label: 'High', className: 'border-critical/40 text-critical' },
  medium: { label: 'Medium', className: 'border-warning/40 text-warning' },
  low: { label: 'Low', className: 'border-info/40 text-info' },
}

export const EVENT_STATUS_LABELS = {
  logged: 'Logged',
  open: 'Open',
  escalated: 'HQ escalated',
  closed: 'Closed',
}
