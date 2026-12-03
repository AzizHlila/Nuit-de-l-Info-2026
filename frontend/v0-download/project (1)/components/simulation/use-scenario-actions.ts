'use client'

import { useState } from 'react'
import { useSWRConfig } from 'swr'
import { activateScenario, clearEventLog, resetSimulation } from '@/lib/star-command/simulation-api'
import type { ActivatableScenario } from '@/lib/star-command/simulation-types'

export function useScenarioActions() {
  const { mutate } = useSWRConfig()
  const [pending, setPending] = useState<ActivatableScenario | null>(null)

  // A scenario touches mission status, alerts, subsystems, timeline and telemetry,
  // so revalidate every cached key to keep all pages consistent.
  const refreshAll = () => mutate(() => true)

  async function activate(id: ActivatableScenario) {
    setPending(id)
    try {
      await activateScenario(id)
      await refreshAll()
    } finally {
      setPending(null)
    }
  }

  async function reset() {
    setPending('normal')
    try {
      await resetSimulation()
      await refreshAll()
    } finally {
      setPending(null)
    }
  }

  async function clearLog() {
    await clearEventLog()
    await mutate('event-log')
  }

  return { pending, activate, reset, clearLog }
}
