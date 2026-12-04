import Panel from '../../components/common/Panel.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { PILLARS } from '../../data/expedition.js'
import { ICONS } from '../../utils/icons.js'

const TONE_TEXT = {
  accent: 'text-accent',
  info: 'text-info',
  nominal: 'text-safe',
}

export default function MissionPillars() {
  return (
    <section aria-labelledby="pillars-heading">
      <SectionHeader
        id="pillars-heading"
        eyebrow="Focus areas"
        title="What the mission tests"
        description="Three research threads the console is built around."
      />
      <div className="grid gap-4 md:grid-cols-3">
        {PILLARS.map((pillar) => {
          const Icon = ICONS[pillar.icon]
          return (
            <Panel key={pillar.id} as="article" aria-labelledby={`${pillar.id}-pillar-title`} className="flex flex-col gap-4">
              <Icon aria-hidden="true" className={`size-7 ${TONE_TEXT[pillar.tone]}`} />
              <h3 id={`${pillar.id}-pillar-title`} className="text-xl font-semibold text-foreground">
                {pillar.title}
              </h3>
              <p className="text-base leading-relaxed text-muted">{pillar.summary}</p>
              <ul className="mt-auto flex flex-col gap-2 border-t border-border pt-4 text-base text-foreground">
                {pillar.points.map((point) => (
                  <li key={point} className="flex gap-2">
                    <ICONS.ArrowRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )
        })}
      </div>
    </section>
  )
}
