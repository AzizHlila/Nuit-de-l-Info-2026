import EmptyState from '../../components/common/EmptyState.jsx'
import Panel from '../../components/common/Panel.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import Tag from '../../components/common/Tag.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { formatDateTime } from '../../utils/format.js'
import { EVENT_STATUS_LABELS } from '../../utils/status.js'

const VISIBLE_EVENT_LIMIT = 50

export default function EventLog() {
  const { state } = useMission()
  const events = state.events.slice(0, VISIBLE_EVENT_LIMIT)

  return (
    <Panel aria-labelledby="event-log-heading">
      <SectionHeader
        id="event-log-heading"
        eyebrow="Audit trail"
        title="Event log"
        description={`${state.events.length} events this session, newest first.`}
      />

      {events.length === 0 ? (
        <EmptyState title="No events logged" description="Trigger a scenario to start the event trail." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-base">
            <caption className="sr-only">Mission event log, newest first</caption>
            <thead className="border-b border-border font-mono text-sm uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">Time</th>
                <th scope="col" className="py-2 pr-4 font-medium">Type</th>
                <th scope="col" className="py-2 pr-4 font-medium">Source</th>
                <th scope="col" className="py-2 pr-4 font-medium">Severity</th>
                <th scope="col" className="py-2 pr-4 font-medium">Description</th>
                <th scope="col" className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {events.map((event) => (
                <tr key={event.id} className="align-top">
                  <td className="py-3 pr-4 font-mono text-sm whitespace-nowrap text-muted">
                    <time dateTime={event.timestamp}>{formatDateTime(event.timestamp)}</time>
                  </td>
                  <td className="py-3 pr-4 text-foreground">{event.type}</td>
                  <td className="py-3 pr-4 text-muted">{event.source}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={event.severity} />
                  </td>
                  <td className="max-w-md py-3 pr-4 text-muted">{event.description}</td>
                  <td className="py-3">
                    <Tag>{EVENT_STATUS_LABELS[event.status] ?? event.status}</Tag>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
