import type { ActivatableScenario, ScenarioDef, ScenarioId } from './simulation-types'

export const scenarios: ScenarioDef[] = [
  {
    id: 'normal',
    code: 'SCN-01',
    title: 'Normal desert conditions',
    shortLabel: 'Normal',
    description: 'Seasonal baseline for the Sossusvlei sector. All systems green, explorer resting in camp.',
    effects: ['Air 33°C · ground 51°C', 'Explorer status: stable', 'Systems operating normally'],
    severity: 'nominal',
    requiresConfirm: false,
  },
  {
    id: 'extreme-heat',
    code: 'SCN-02',
    title: 'Extreme heat / heatstroke risk',
    shortLabel: 'Extreme heat',
    description: 'Peak-day heat dome over the dune field. Physiological heat-stress thresholds are crossed.',
    effects: ['Ground +70°C · air 47°C', 'Explorer status: heatstroke risk', 'High-priority heat alert'],
    severity: 'critical',
    requiresConfirm: true,
  },
  {
    id: 'storm',
    code: 'SCN-03',
    title: 'Imminent storm warning',
    shortLabel: 'Storm',
    description: 'South-west sand storm front closing on camp. Wind speed climbs toward gale force.',
    effects: ['Wind ramps to 78 km/h', 'Storm warning raised', 'Mission: emergency return'],
    severity: 'high',
    requiresConfirm: true,
  },
  {
    id: 'snake',
    code: 'SCN-04',
    title: 'Perimeter snake alert — CH2019',
    shortLabel: 'Snake alert',
    description: 'CH2019 thermal camera picks up a reptile signature inside the habitat perimeter.',
    effects: ['Reptile detected 6 m N', 'Security alert raised', 'CH2019 switches to tracking'],
    severity: 'elevated',
    requiresConfirm: true,
  },
  {
    id: 'low-battery',
    code: 'SCN-05',
    title: 'Low battery / explorer inactivity',
    shortLabel: 'Low battery',
    description: 'Energy bank and robot battery drop below reserve while the explorer stops responding.',
    effects: ['Energy bank 14% · CH2019 7%', 'No movement for 96 min', 'Equipment + inactivity warnings'],
    severity: 'high',
    requiresConfirm: true,
  },
]

export const scenarioById = Object.fromEntries(scenarios.map((s) => [s.id, s])) as Record<
  ActivatableScenario,
  ScenarioDef
>

export function scenarioLabel(id: ScenarioId) {
  return id === 'baseline' ? 'Baseline feed' : scenarioById[id].shortLabel
}
