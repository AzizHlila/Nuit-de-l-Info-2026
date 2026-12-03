import type { Metadata } from 'next'
import { ModulePlaceholder } from '@/components/star-command/module-placeholder'

export const metadata: Metadata = { title: 'System Settings — Extreme Explorer' }

export default function Page() {
  return (
    <ModulePlaceholder
      eyebrow="Module · System Settings"
      title="System Settings"
      description="Backend connection, alert thresholds and operator preferences. This module is scheduled for the next build."
    />
  )
}
