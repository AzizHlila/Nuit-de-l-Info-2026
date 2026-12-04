// dueInDays is relative to the end of the current day: 0 is due tonight, negative values are already overdue.
export const CHECKLIST_SECTIONS = [
  {
    id: 'physiological',
    title: 'Physiological health checks',
    icon: 'HeartPulse',
    tasks: [
      { id: 'phys-hydration', label: 'Hydration and urine colour log', priority: 'high', dueInDays: 0 },
      { id: 'phys-weight', label: 'Morning body-weight check', priority: 'medium', dueInDays: 0 },
      { id: 'phys-sleep', label: 'Sleep quality and resting heart rate', priority: 'medium', dueInDays: 1 },
    ],
  },
  {
    id: 'medical',
    title: 'Medical assessments',
    icon: 'Stethoscope',
    tasks: [
      { id: 'med-wound', label: 'Skin and wound inspection', priority: 'high', dueInDays: 0 },
      { id: 'med-heat', label: 'Heat-illness screening: cramps, nausea, confusion', priority: 'high', dueInDays: 0 },
      { id: 'med-kit', label: 'Medical kit expiry review', priority: 'low', dueInDays: 6 },
    ],
  },
  {
    id: 'environmental',
    title: 'Environmental sampling',
    icon: 'Microscope',
    tasks: [
      { id: 'env-soil', label: 'Soil temperature profile at sample plot B', priority: 'medium', dueInDays: 1 },
      { id: 'env-humidity', label: 'Atmospheric humidity transect', priority: 'medium', dueInDays: -1 },
      { id: 'env-dust', label: 'Dust deposition collection', priority: 'low', dueInDays: 2 },
    ],
  },
  {
    id: 'scientific',
    title: 'Scientific measurements',
    icon: 'Compass',
    tasks: [
      { id: 'sci-uv', label: 'UV index logging', priority: 'low', dueInDays: 0 },
      { id: 'sci-energy', label: 'Energy expenditure log for the day', priority: 'medium', dueInDays: 1 },
      { id: 'sci-irradiance', label: 'Solar irradiance reading at noon', priority: 'medium', dueInDays: 0 },
    ],
  },
  {
    id: 'logs',
    title: 'Mission logs',
    icon: 'NotebookPen',
    tasks: [
      { id: 'log-daily', label: 'Daily voice log uploaded to HQ', priority: 'high', dueInDays: 0 },
      { id: 'log-cache', label: 'Water cache inventory entry', priority: 'medium', dueInDays: -2 },
      { id: 'log-incident', label: 'Incident review summary', priority: 'low', dueInDays: 3 },
    ],
  },
]

export const MAINTENANCE_GROUPS = [
  {
    id: 'solar',
    title: 'Solar panels',
    icon: 'SunMedium',
    tasks: [
      { id: 'solar-clean', label: 'Clean dust from the panel array', priority: 'high', dueInDays: -1 },
      { id: 'solar-torque', label: 'Check frame mounting torque', priority: 'medium', dueInDays: 2 },
      { id: 'solar-output', label: 'Log output against irradiance', priority: 'low', dueInDays: 0 },
    ],
  },
  {
    id: 'wind',
    title: 'Wind turbines',
    icon: 'Fan',
    tasks: [
      { id: 'wind-blades', label: 'Inspect blade edges for sand erosion', priority: 'high', dueInDays: 3 },
      { id: 'wind-bearing', label: 'Grease yaw bearing', priority: 'medium', dueInDays: 5 },
    ],
  },
  {
    id: 'habitat',
    title: 'Habitat systems',
    icon: 'House',
    tasks: [
      { id: 'habitat-canopy', label: 'Check shade canopy tension', priority: 'high', dueInDays: 0 },
      { id: 'habitat-filter', label: 'Test water filter flow rate', priority: 'medium', dueInDays: 1 },
      { id: 'habitat-fan', label: 'Verify cooling fan operation', priority: 'high', dueInDays: -2 },
    ],
  },
  {
    id: 'survival',
    title: 'Survival systems',
    icon: 'LifeBuoy',
    tasks: [
      { id: 'survival-beacon', label: 'Inspect emergency beacon battery', priority: 'high', dueInDays: 0 },
      { id: 'survival-blanket', label: 'Restock heat blanket and shelter kit', priority: 'medium', dueInDays: 4 },
      { id: 'survival-flares', label: 'Test signal mirror and flares', priority: 'low', dueInDays: 6 },
    ],
  },
  {
    id: 'qrx16',
    title: 'QrX16 rover',
    icon: 'Truck',
    tasks: [
      { id: 'qrx-tensioner', label: 'Replace worn track tensioner', priority: 'medium', dueInDays: 2 },
      { id: 'qrx-lidar', label: 'Calibrate lidar sensor', priority: 'high', dueInDays: -1 },
      { id: 'qrx-charge', label: 'Charge-cycle health check', priority: 'high', dueInDays: 0 },
    ],
  },
  {
    id: 'ch2019',
    title: 'CH2019 robot',
    icon: 'Bot',
    tasks: [
      { id: 'ch-sensors', label: 'Recalibrate perimeter sensors', priority: 'high', dueInDays: 0 },
      { id: 'ch-firmware', label: 'Update patrol route firmware', priority: 'medium', dueInDays: 3 },
      { id: 'ch-lens', label: 'Clean thermal camera lens', priority: 'medium', dueInDays: -3 },
    ],
  },
]
