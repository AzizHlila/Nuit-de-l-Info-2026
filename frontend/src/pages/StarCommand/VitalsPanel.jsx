import Panel from '../../components/common/Panel.jsx'
import ProgressBar from '../../components/common/ProgressBar.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { readingStatuses } from '../../utils/readingStatus.js'
import { formatElapsed } from '../../utils/format.js'
import { cn } from '../../utils/cn.js'

function VitalRow({ label, value, status, detail }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <dt className="text-lg text-muted">{label}</dt>
      <dd className="flex items-center gap-3">
        <span className={cn('font-mono text-2xl tabular-nums text-foreground')}>{value}</span>
        {status && <StatusBadge status={status} label={detail} />}
      </dd>
    </div>
  )
}

export default function VitalsPanel({ summary, className }) {
  const { state, feedMode } = useMission()
  const statuses = readingStatuses(state.environment, state.vitals)
  const { alertness, inactivity, minutesInactive, isMoving } = summary

  return (
    <Panel aria-labelledby="vitals-heading" className={cn('flex flex-col', className)}>
      <SectionHeader id="vitals-heading" eyebrow="Explorer" title="Vitals and activity" />

      <dl className="divide-y divide-border">
        <VitalRow
          label="Heart rate"
          value={`${state.vitals.heartRate.toFixed(0)} bpm`}
          status={statuses.heartRate}
          detail={statuses.heartRate === 'warning' ? 'Outside range' : 'In range'}
        />
        <VitalRow
          label="Body temperature"
          value={`${state.vitals.bodyTemp.toFixed(1)} °C`}
          status={statuses.bodyTemp}
          detail={statuses.bodyTemp === 'nominal' ? 'In range' : 'Elevated'}
        />
        <VitalRow
          label="Activity"
          value={isMoving ? 'Active' : 'Stationary'}
          status={isMoving ? 'nominal' : 'info'}
          detail={isMoving ? 'Moving' : 'At rest'}
        />
        <VitalRow
          label="Last movement"
          value={formatElapsed(minutesInactive)}
          status={inactivity}
          detail={inactivity === 'nominal' ? 'Recent' : 'Inactive'}
        />
        <VitalRow label="Alertness" value={alertness.label} status={alertness.status} detail={alertness.label} />
      </dl>

      <div className="mt-5">
        <div className="flex justify-between text-base text-muted">
          <span>Movement intensity</span>
          <span className="font-mono tabular-nums">{state.vitals.movement.toFixed(0)}%</span>
        </div>
        <ProgressBar value={state.vitals.movement} label="Movement intensity" status="info" className="mt-2" />
      </div>

      <p className="mt-auto pt-6 text-base leading-relaxed text-muted">
        {feedMode === FEED_MODE.LIVE ? 'Live sensor feed from the simulation engine.' : 'Simulated sensor feed'} for
        demonstration. This is not medical monitoring and must not be used for clinical decisions.
      </p>
    </Panel>
  )
}
