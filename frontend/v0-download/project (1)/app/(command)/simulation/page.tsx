import type { Metadata } from 'next'
import { EnvironmentalTelemetry } from '@/components/simulation/environmental-telemetry'
import { EventLog } from '@/components/simulation/event-log'
import { LabHeader } from '@/components/simulation/lab-header'
import { PhysiologicalTelemetry } from '@/components/simulation/physiological-telemetry'
import { ScenarioControlCenter } from '@/components/simulation/scenario-control-center'
import { SimulationNotice } from '@/components/star-command/simulation-notice'

export const metadata: Metadata = {
  title: 'Telemetry & Simulation Lab — Extreme Explorer',
  description: 'Environmental intelligence, physiological monitoring and real-time scenario testing.',
}

export default function SimulationPage() {
  return (
    <>
      <SimulationNotice />
      <LabHeader />
      <EnvironmentalTelemetry />
      <PhysiologicalTelemetry />
      <ScenarioControlCenter />
      <EventLog />
    </>
  )
}
