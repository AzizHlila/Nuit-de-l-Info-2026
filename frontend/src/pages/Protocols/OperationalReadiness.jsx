import Panel from '../../components/common/Panel.jsx'
import ProgressBar from '../../components/common/ProgressBar.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { ICONS } from '../../utils/icons.js'
import { cn } from '../../utils/cn.js'

export default function OperationalReadiness({ report, overallReadiness }) {
  const Icon = report.go ? ICONS.CircleCheck : ICONS.CircleAlert

  return (
    <section aria-labelledby="readiness-heading">
      <SectionHeader
        id="readiness-heading"
        eyebrow="Section E"
        title="Operational readiness"
        description="Go/no-go is GO only when every essential item is packed, batteries and comms are healthy, and no critical alert is open."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Panel
          role="status"
          aria-live="polite"
          className={cn(
            'flex flex-col gap-4',
            report.go ? 'border-safe/40 bg-safe/10' : 'border-critical/40 bg-critical/10',
          )}
        >
          <div className="flex items-center gap-3">
            <Icon aria-hidden="true" className={cn('size-10 shrink-0', report.go ? 'text-safe' : 'text-critical')} />
            <div>
              <p className="font-mono text-4xl font-bold tracking-wider text-foreground">
                {report.go ? 'GO' : 'NO-GO'}
              </p>
              <StatusBadge status={report.go ? 'nominal' : 'critical'} label={report.go ? 'Ready to depart' : 'Blocked'} />
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-foreground">
              {report.go ? 'No blockers' : `${report.blockers.length} blocker${report.blockers.length > 1 ? 's' : ''}`}
            </h3>
            {report.blockers.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-base text-foreground">
                {report.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="flex justify-between text-base text-muted">
              <span>Overall readiness</span>
              <span className="font-mono tabular-nums">{overallReadiness}%</span>
            </div>
            <ProgressBar value={overallReadiness} label="Overall readiness" status={report.go ? 'nominal' : 'critical'} className="mt-2" />
          </div>
        </Panel>

        <Panel className="flex flex-col">
          <h3 className="text-lg font-semibold text-foreground">Readiness checks</h3>
          <ul className="mt-2 divide-y divide-border">
            {report.checks.map((check) => (
              <li key={check.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-base font-medium text-foreground">{check.label}</p>
                  <StatusBadge status={check.ready ? 'nominal' : 'critical'} label={check.ready ? 'Ready' : 'Not ready'} />
                </div>
                <p className="text-base text-muted">{check.detail}</p>
                {check.value !== undefined && (
                  <ProgressBar value={check.value} label={check.label} status={check.ready ? 'nominal' : 'warning'} />
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </section>
  )
}
