// consumable items scale with the selected duration (perDay × days); equipment needs a single unit.
export const GEAR_DURATIONS = [1, 2, 4]
export const INITIAL_GEAR_DURATION = 2

export const GEAR_CATEGORIES = [
  {
    id: 'water',
    title: 'Water supplies',
    items: [
      { id: 'water-litres', label: 'Drinking water', unit: 'L', kind: 'consumable', perDay: 6, essential: true, packed: 14 },
    ],
  },
  {
    id: 'food',
    title: 'Food supplies',
    items: [
      { id: 'food-rations', label: 'Energy rations', unit: 'packs', kind: 'consumable', perDay: 3, essential: true, packed: 8 },
    ],
  },
  {
    id: 'comms',
    title: 'Communication equipment',
    items: [
      { id: 'comms-sat', label: 'Satellite messenger with SOS', kind: 'equipment', essential: true, packed: 0 },
      { id: 'comms-radio', label: 'Handheld radio (backup)', kind: 'equipment', essential: false, packed: 1 },
    ],
  },
  {
    id: 'nav',
    title: 'Navigation tools',
    items: [
      { id: 'nav-gps', label: 'GPS unit', kind: 'equipment', essential: true, packed: 1 },
      { id: 'nav-map', label: 'Paper map and compass', kind: 'equipment', essential: false, packed: 1 },
    ],
  },
  {
    id: 'medical',
    title: 'Medical supplies',
    items: [
      { id: 'med-kit', label: 'First-aid and heat-illness kit', kind: 'equipment', essential: true, packed: 1 },
      { id: 'med-electrolytes', label: 'Electrolyte sachets', unit: 'sachets', kind: 'consumable', perDay: 2, essential: true, packed: 6 },
    ],
  },
  {
    id: 'survival',
    title: 'Survival equipment',
    items: [
      { id: 'surv-shelter', label: 'Emergency shelter and heat blanket', kind: 'equipment', essential: true, packed: 1 },
      { id: 'surv-signal', label: 'Signal mirror and flares', kind: 'equipment', essential: false, packed: 0 },
    ],
  },
  {
    id: 'power',
    title: 'Batteries and chargers',
    items: [
      { id: 'pwr-packs', label: 'Charged battery packs', unit: 'packs', kind: 'consumable', perDay: 1, essential: true, packed: 3 },
      { id: 'pwr-solar', label: 'Portable solar charger', kind: 'equipment', essential: true, packed: 0 },
    ],
  },
  {
    id: 'connectors',
    title: 'Technical connectors',
    items: [
      { id: 'conn-kit', label: 'Connector kit: USB-C, MC4, rover dock', kind: 'equipment', essential: true, packed: 1 },
      { id: 'conn-spares', label: 'Spare fuses and adapters', kind: 'equipment', essential: false, packed: 0 },
    ],
  },
]

export const INITIAL_GEAR_PACKED = Object.fromEntries(
  GEAR_CATEGORIES.flatMap((category) => category.items.map((item) => [item.id, item.packed])),
)
