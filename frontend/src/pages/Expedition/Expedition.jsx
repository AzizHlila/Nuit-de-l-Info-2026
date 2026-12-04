import PageHeader from '../../components/common/PageHeader.jsx'
import ArchitectureDiagram from './ArchitectureDiagram.jsx'
import DemoGuide from './DemoGuide.jsx'
import HqUplink from './HqUplink.jsx'
import MissionBackground from './MissionBackground.jsx'
import MissionPillars from './MissionPillars.jsx'

export default function Expedition() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Expedition hub"
        title="Expedition Hub"
        description="The mission behind NAMIB, the system architecture that supports it, and a guide for reviewing the console."
      />
      <MissionBackground />
      <MissionPillars />
      <ArchitectureDiagram />
      <HqUplink />
      <DemoGuide />
    </div>
  )
}
