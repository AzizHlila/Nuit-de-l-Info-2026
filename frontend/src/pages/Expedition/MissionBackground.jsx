import Panel from '../../components/common/Panel.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { MISSION } from '../../data/mission.js'

const FACTS = [
  { label: 'Duration', value: `${MISSION.durationDays} days` },
  { label: 'Crew', value: '1 explorer' },
  { label: 'Base', value: MISSION.camp },
  { label: 'Support', value: 'Star Command HQ' },
]

export default function MissionBackground() {
  return (
    <Panel aria-labelledby="background-heading" className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
      <div>
        <SectionHeader id="background-heading" eyebrow="The expedition" title="One explorer, one desert" />
        <div className="flex flex-col gap-4 text-base leading-relaxed text-muted">
          <p>
            {MISSION.explorer} lives alone at {MISSION.camp} for {MISSION.durationDays} days, making raids into
            the dunes and returning to camp between them.
          </p>
          <p>
            Heat, isolation and distance make small problems dangerous. NAMIB keeps watch over the explorer&apos;s
            health, the habitat and the equipment, so HQ hears about trouble early and can act before it becomes an
            emergency.
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-4">
        {FACTS.map((fact) => (
          <div key={fact.label} className="rounded-lg border border-border bg-panel p-4">
            <dt className="text-base text-muted">{fact.label}</dt>
            <dd className="mt-1 text-lg font-medium text-foreground">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
