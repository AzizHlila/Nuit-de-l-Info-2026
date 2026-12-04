import SectionHeader from '../../components/common/SectionHeader.jsx'
import SystemStatusCard from '../../components/common/SystemStatusCard.jsx'
import { useMission } from '../../context/MissionContext.jsx'

export default function SubsystemSnapshot() {
  const { state } = useMission()

  return (
    <section aria-labelledby="subsystems-heading">
      <SectionHeader
        id="subsystems-heading"
        eyebrow="Systems"
        title="Subsystem snapshot"
        description="Energy, water, habitat, comms, security and the two field robots."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Object.entries(state.subsystems).map(([key, subsystem]) => (
          <SystemStatusCard key={key} subsystem={subsystem} />
        ))}
      </div>
    </section>
  )
}
