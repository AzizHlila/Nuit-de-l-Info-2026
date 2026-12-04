import Panel from '../../components/common/Panel.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { DEMO_GUIDE } from '../../data/expedition.js'
import { ICONS } from '../../utils/icons.js'

export default function DemoGuide() {
  return (
    <section aria-labelledby="guide-heading">
      <SectionHeader
        id="guide-heading"
        eyebrow="For reviewers"
        title="Demo guide"
        description="What each part of the system does and how it fits together."
      />

      <ul className="grid gap-4 md:grid-cols-2">
        {DEMO_GUIDE.map((item) => {
          const Icon = ICONS[item.icon]
          return (
            <li key={item.id}>
              <Panel as="article" aria-labelledby={`${item.id}-guide-title`} className="flex h-full flex-col gap-3">
                <div className="flex items-center gap-3">
                  <Icon aria-hidden="true" className="size-6 shrink-0 text-accent" />
                  <h3 id={`${item.id}-guide-title`} className="text-lg font-semibold text-foreground">
                    {item.title}
                  </h3>
                </div>
                <p className="text-base leading-relaxed text-muted">{item.body}</p>
              </Panel>
            </li>
          )
        })}
      </ul>

      <Panel className="mt-6 border-accent/40">
        <h3 className="text-lg font-semibold text-foreground">Try the emergency path</h3>
        <p className="mt-2 text-base leading-relaxed text-muted">
          Open Simulation Lab and trigger Extreme heat. Then switch to Star Command to see the heatstroke index, the
          raised alert and HQ escalation update together. Acknowledge the alert, then reset the simulation to return to
          baseline.
        </p>
      </Panel>
    </section>
  )
}
