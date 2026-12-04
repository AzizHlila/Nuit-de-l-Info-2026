import PageHeader from '../../components/common/PageHeader.jsx'
import { useNow } from '../../hooks/useNow.js'
import { useMissionSummary } from '../../hooks/useMissionSummary.js'
import ExplorerStatusBanner from './ExplorerStatusBanner.jsx'
import EnvironmentTelemetry from './EnvironmentTelemetry.jsx'
import VitalsPanel from './VitalsPanel.jsx'
import VigilancePanel from './VigilancePanel.jsx'
import ActiveAlerts from './ActiveAlerts.jsx'
import SubsystemSnapshot from './SubsystemSnapshot.jsx'
import MissionLocation from './MissionLocation.jsx'

export default function StarCommand() {
  const now = useNow(15000)
  const summary = useMissionSummary(now)

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Mission control"
        title="Star Command"
        description="Live view of the explorer, environment and subsystems. Alerts raised here escalate to HQ and stay logged."
      />
      <ExplorerStatusBanner summary={summary} />
      <EnvironmentTelemetry summary={summary} />
      <div className="grid gap-6 xl:grid-cols-3">
        <VitalsPanel summary={summary} className="xl:col-span-1" />
        <ActiveAlerts summary={summary} className="xl:col-span-2" />
      </div>
      <VigilancePanel />
      <SubsystemSnapshot />
      <MissionLocation />
    </div>
  )
}
