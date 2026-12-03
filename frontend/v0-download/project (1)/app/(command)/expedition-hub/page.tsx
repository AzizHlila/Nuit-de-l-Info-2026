import type { Metadata } from 'next'
import { ModulePlaceholder } from '@/components/star-command/module-placeholder'

export const metadata: Metadata = { title: 'Expedition Hub — Extreme Explorer' }

export default function Page() {
  return (
    <ModulePlaceholder
      eyebrow="Module · Expedition Hub"
      title="Expedition Hub"
      description="Route planning, raid logs and the 121-day mission calendar. This module is scheduled for the next build."
    />
  )
}
