import type { Metadata } from 'next'
import { GearTemplates } from '@/components/protocols/gear-templates'
import { MaintenanceSection } from '@/components/protocols/maintenance-section'
import { ProtocolChecklist } from '@/components/protocols/protocol-checklist'
import { ProtocolsHeader } from '@/components/protocols/protocols-header'
import { ProtocolsProvider } from '@/components/protocols/protocols-provider'
import { ReadinessPanel } from '@/components/protocols/readiness-panel'
import { SimulationNotice } from '@/components/star-command/simulation-notice'

export const metadata: Metadata = {
  title: 'Mission Protocols & Maintenance — Extreme Explorer',
  description: 'Operational readiness, scientific routines and expedition preparation.',
}

export default function ProtocolsPage() {
  return (
    <>
      <SimulationNotice />
      <ProtocolsProvider>
        <div className="flex flex-col gap-6">
          <ProtocolsHeader />
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <ProtocolChecklist />
            <MaintenanceSection />
          </div>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
            <GearTemplates />
            <ReadinessPanel />
          </div>
        </div>
      </ProtocolsProvider>
    </>
  )
}
