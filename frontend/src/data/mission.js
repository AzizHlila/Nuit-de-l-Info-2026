export const MISSION = {
  id: 'NAMIB-01',
  title: 'Seul dans le Namib',
  explorer: 'Stéphane Lévin',
  durationDays: 121,
  startingDay: 37,
  camp: 'Camp Alpha',
}

export const MOVEMENT_THRESHOLD = 20
export const HISTORY_LIMIT = 48

export const BASELINE_READINGS = {
  groundTemp: 45,
  airTemp: 32,
  humidity: 18,
  windSpeed: 9,
  visibilityKm: 14,
  heartRate: 78,
  bodyTemp: 36.8,
  movement: 34,
}

export const BASELINE_TARGETS = { ...BASELINE_READINGS, condition: 'Clear' }

export const BASELINE_SUBSYSTEMS = {
  energy: {
    label: 'Energy',
    icon: 'Zap',
    status: 'nominal',
    value: 86,
    unit: '%',
    metric: 'Battery bank',
    detail: 'Solar array 1.8 kW · loads nominal',
  },
  water: {
    label: 'Water',
    icon: 'Droplets',
    status: 'nominal',
    value: 72,
    unit: '%',
    metric: 'Reserve',
    detail: '9.4 L stored · filtration active',
  },
  habitat: {
    label: 'Habitat',
    icon: 'Tent',
    status: 'nominal',
    value: 94,
    unit: '%',
    metric: 'Shelter integrity',
    detail: 'Interior 24°C · shade canopy secured',
  },
  communications: {
    label: 'Communications',
    icon: 'Radio',
    status: 'nominal',
    value: 88,
    unit: '%',
    metric: 'Link quality',
    detail: 'Satellite link stable · last ping 00:42 ago',
  },
  security: {
    label: 'Security',
    icon: 'ShieldCheck',
    status: 'nominal',
    value: 100,
    unit: '%',
    metric: 'Perimeter sensors',
    detail: 'All sectors armed · 0 contacts',
  },
  qrx16: {
    label: 'QrX16 rover',
    icon: 'Truck',
    status: 'nominal',
    value: 61,
    unit: '%',
    metric: 'Battery',
    detail: 'Idle at charging dock',
  },
  ch2019: {
    label: 'CH2019 robot',
    icon: 'Bot',
    status: 'nominal',
    value: 74,
    unit: '%',
    metric: 'Battery',
    detail: 'Patrol sector NE ready',
  },
}

export const INITIAL_SUBSYSTEM_OVERRIDES = {
  ch2019: {
    status: 'warning',
    value: 22,
    detail: 'Battery 22% · charging at dock, patrol paused',
  },
}

export const INITIAL_COMPLETED_TASK_IDS = [
  'phys-hydration',
  'med-wound',
  'log-daily',
  'solar-output',
  'habitat-filter',
]
