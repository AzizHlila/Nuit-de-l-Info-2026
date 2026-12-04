import PageHeader from '../../components/common/PageHeader.jsx'
import EventLog from './EventLog.jsx'
import LiveSensorOverview from './LiveSensorOverview.jsx'
import ScenarioSimulator from './ScenarioSimulator.jsx'
import TelemetryCharts from './TelemetryCharts.jsx'

export default function Simulation() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Scenario testing"
        title="Simulation Lab"
        description="Trigger realistic events and watch the environment, subsystems, alerts and HQ escalation respond together."
      />
      <LiveSensorOverview />
      <ScenarioSimulator />
      <TelemetryCharts />
      <EventLog />
    </div>
  )
}
