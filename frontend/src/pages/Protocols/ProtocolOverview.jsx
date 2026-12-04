import Panel from '../../components/common/Panel.jsx'
import ProgressBar from '../../components/common/ProgressBar.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { cn } from '../../utils/cn.js'

function Stat({ label, value, tone }) {
  return (
    <Panel className="flex flex-col gap-1 p-4">
      <p className="text-base uppercase tracking-wide text-muted">{label}</p>
      <p className={cn('font-mono text-3xl tabular-nums text-foreground', tone)}>{value}</p>
    </Panel>
  )
}

export default function ProtocolOverview({ stats, overallReadiness }) {
  return (
    <section aria-labelledby="overview-heading">
      <SectionHeader
        id="overview-heading"
        eyebrow="Section A"
        title="Overview"
        description="Readiness blends task completion and gear packing equally."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Total tasks" value={stats.total} />
        <Stat label="Completed" value={stats.completed} />
        <Stat label="Pending" value={stats.pending} />
        <Stat label="Overdue" value={stats.overdue} tone={stats.overdue > 0 ? 'text-critical' : undefined} />
        <Panel className="flex flex-col gap-3 p-4">
          <div className="flex items-baseline justify-between">
            <p className="text-base uppercase tracking-wide text-muted">Overall readiness</p>
            <p className="font-mono text-2xl tabular-nums text-foreground">{overallReadiness}%</p>
          </div>
          <ProgressBar value={overallReadiness} label="Overall readiness" status="info" />
        </Panel>
      </div>
    </section>
  )
}
