import { ActivityTimeline } from '@/components/star-command/activity-timeline'
import { AlertsFeed } from '@/components/star-command/alerts-feed'
import { ExplorerStatusBanner } from '@/components/star-command/explorer-status-banner'
import { SimulationNotice } from '@/components/star-command/simulation-notice'
import { SubsystemsGrid } from '@/components/star-command/subsystems-grid'
import { VigilancePanel } from '@/components/star-command/vigilance-panel'

export default function StarCommandPage() {
  return (
    <>
      <SimulationNotice />
      <ExplorerStatusBanner />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <VigilancePanel />
        <AlertsFeed />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <SubsystemsGrid />
        <ActivityTimeline />
      </div>
    </>
  )
}
