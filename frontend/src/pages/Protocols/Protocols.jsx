import PageHeader from '../../components/common/PageHeader.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { useNow } from '../../hooks/useNow.js'
import { CHECKLIST_SECTIONS, MAINTENANCE_GROUPS } from '../../data/protocols.js'
import { readinessReport, taskStats } from '../../utils/readiness.js'
import ProtocolOverview from './ProtocolOverview.jsx'
import TaskGroups from './TaskGroups.jsx'
import GearPreparation from './GearPreparation.jsx'
import OperationalReadiness from './OperationalReadiness.jsx'

export default function Protocols() {
  const { state } = useMission()
  const now = useNow(15000)
  const stats = taskStats(state.taskStatus, now)
  const report = readinessReport({ gear: state.gear, subsystems: state.subsystems, alerts: state.alerts })
  const overallReadiness = Math.round((stats.completionPct + report.packingPct) / 2)

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Duties and readiness"
        title="Mission Protocols"
        description="Daily checklists, maintenance, gear preparation and go/no-go readiness. Changes here are shared with Star Command."
      />

      <ProtocolOverview stats={stats} overallReadiness={overallReadiness} />

      <section aria-labelledby="checklists-heading">
        <SectionHeader
          id="checklists-heading"
          eyebrow="Section B"
          title="Scientific and medical checklists"
          description="Health, sampling, measurement and logging duties for the day."
        />
        <TaskGroups groups={CHECKLIST_SECTIONS} now={now} />
      </section>

      <section aria-labelledby="maintenance-heading">
        <SectionHeader
          id="maintenance-heading"
          eyebrow="Section C"
          title="Equipment maintenance"
          description="Solar, wind, habitat, survival and robotic systems. Overdue tasks are flagged in red."
        />
        <TaskGroups groups={MAINTENANCE_GROUPS} now={now} />
      </section>

      <GearPreparation report={report} />

      <OperationalReadiness report={report} overallReadiness={overallReadiness} />
    </div>
  )
}
