import AlertCard from '../../components/common/AlertCard.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import Panel from '../../components/common/Panel.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { cn } from '../../utils/cn.js'

export default function ActiveAlerts({ summary, className }) {
  const { acknowledgeAlert } = useMission()
  const { visibleAlerts, openAlertCount } = summary

  return (
    <Panel aria-labelledby="alerts-heading" className={cn('flex flex-col', className)}>
      <SectionHeader
        id="alerts-heading"
        eyebrow="HQ channel"
        title="Active alerts"
        description={`${openAlertCount} awaiting acknowledgement. Acknowledging records the response in the event log.`}
      />

      {visibleAlerts.length === 0 ? (
        <EmptyState
          icon="ShieldCheck"
          title="No active alerts"
          description="All monitored channels are nominal."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {visibleAlerts.map((alert) => (
            <li key={alert.id}>
              <AlertCard alert={alert} onAcknowledge={acknowledgeAlert} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
