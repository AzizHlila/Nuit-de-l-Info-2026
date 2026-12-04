export const PILLARS = [
  {
    id: 'human',
    title: 'Human adaptation & autonomy',
    summary: 'Explorer health, survival, alertness and self-sufficiency across months alone in the desert.',
    icon: 'HeartPulse',
    tone: 'accent',
    points: [
      'Heat stress and hydration tracked before they become emergencies',
      'Daily checks for alertness, sleep and inactivity',
      'Water, food and energy reserves sized for every raid',
    ],
  },
  {
    id: 'connected',
    title: 'Connected & predictive technology',
    summary: 'Sensors, automated monitoring and predictive alerts that give HQ earlier warning than the explorer alone.',
    icon: 'Cpu',
    tone: 'info',
    points: [
      'Environmental sensors forecast heat and storm exposure',
      'Subsystem telemetry flags degraded equipment early',
      'Alerts escalate to HQ with a logged acknowledgement trail',
    ],
  },
  {
    id: 'analogs',
    title: 'Space exploration analogs',
    summary: 'Extreme-environment research on isolation, autonomy and monitoring technologies relevant to future space missions.',
    icon: 'Orbit',
    tone: 'nominal',
    points: [
      'Long-duration isolation and autonomy under real constraints',
      'Remote monitoring designed for limited communication links',
      'Decision support for emergency response far from help',
    ],
  },
]

export const ARCHITECTURE_NODES = [
  { id: 'health', label: 'Health monitoring', icon: 'HeartPulse', source: 'vitals' },
  { id: 'habitat', label: 'Habitat', icon: 'House', subsystem: 'habitat' },
  { id: 'water', label: 'Water', icon: 'Droplets', subsystem: 'water' },
  { id: 'energy', label: 'Energy', icon: 'Zap', subsystem: 'energy' },
  { id: 'security', label: 'Security', icon: 'ShieldCheck', subsystem: 'security' },
  { id: 'communications', label: 'Communications', icon: 'Radio', subsystem: 'communications' },
  { id: 'weather', label: 'Weather', icon: 'CloudSun', source: 'environment' },
  { id: 'drone', label: 'Drone', icon: 'Drone', source: 'standby' },
  { id: 'qrx16', label: 'QrX16 rover', icon: 'Truck', subsystem: 'qrx16' },
  { id: 'ch2019', label: 'CH2019 robot', icon: 'Bot', subsystem: 'ch2019' },
  { id: 'hq', label: 'Star Command HQ', icon: 'Radar', source: 'connection' },
]

export const DEMO_GUIDE = [
  {
    id: 'what',
    title: 'What NAMIB does',
    icon: 'Orbit',
    body: 'NAMIB watches over a solo explorer in a hostile environment. It combines environmental readings, vitals, equipment status and alerts into one picture so HQ can see trouble coming and act before it becomes an emergency.',
  },
  {
    id: 'web',
    title: 'How the web application works',
    icon: 'Monitor',
    body: 'Star Command shows the mission at a glance. Mission Protocols tracks duties and gear readiness. The Simulation Lab triggers realistic scenarios that update the shared mission state, so every page reflects the same data.',
  },
  {
    id: 'mobile',
    title: 'How the mobile app complements it',
    icon: 'Smartphone',
    body: 'The mobile companion is intended for the explorer in the field: quick check-ins, alert acknowledgement and checklist updates when the signal allows. The web console stays the place where HQ operators make decisions.',
  },
  {
    id: 'backend',
    title: 'How the backend connects everything',
    icon: 'Server',
    body: 'All data flows through a single services layer. Today it runs a simulated telemetry feed. The same interface can be backed by a WebSocket or REST API from the explorer’s devices without changing the pages.',
  },
  {
    id: 'simulation',
    title: 'How simulations demonstrate emergency response',
    icon: 'FlaskConical',
    body: 'Each scenario changes sensors, subsystems and alerts together, then shows how HQ escalates, the explorer is recalled and the event is logged. Reset returns the mission to baseline in one step.',
  },
]
