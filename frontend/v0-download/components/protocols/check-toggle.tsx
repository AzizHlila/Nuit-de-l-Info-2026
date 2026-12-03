'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export function CheckToggle({
  checked,
  onToggle,
  label,
  tone = 'primary',
}: {
  checked: boolean
  onToggle: () => void
  label: string
  tone?: 'primary' | 'critical'
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
        checked
          ? 'border-primary bg-primary text-primary-foreground'
          : tone === 'critical'
            ? 'border-destructive/70 hover:border-destructive'
            : 'border-muted-foreground/50 hover:border-foreground',
      )}
    >
      {checked && <Check className="size-4" strokeWidth={3} aria-hidden />}
    </button>
  )
}
