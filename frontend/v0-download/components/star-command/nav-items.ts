import { Compass, FlaskConical, Radar, ScrollText, Settings } from 'lucide-react'

export const primaryNav = [
  { href: '/', label: 'Star Command', icon: Radar },
  { href: '/protocols', label: 'Mission Protocols', icon: ScrollText },
  { href: '/simulation', label: 'Simulation Lab', icon: FlaskConical },
  { href: '/expedition-hub', label: 'Expedition Hub', icon: Compass },
] as const

export const settingsNav = { href: '/settings', label: 'System Settings', icon: Settings } as const
