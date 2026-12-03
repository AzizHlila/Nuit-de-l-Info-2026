import { Info } from 'lucide-react'
import { isBackendConfigured } from '@/lib/star-command/api'

export function SimulationNotice() {
  if (isBackendConfigured) return null
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-dashed border-muted-foreground/30 px-4 py-3 text-sm text-muted-foreground"
    >
      <Info className="mt-0.5 size-4 shrink-0" />
      <p className="leading-relaxed">
        <span className="font-medium text-foreground">Demonstration mode.</span> No backend is connected, so every panel
        tagged <span className="font-mono text-xs uppercase tracking-[0.12em]">Simulated</span> shows mock data — not live
        sensor readings or explorer telemetry. Set{' '}
        <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground">NEXT_PUBLIC_STAR_COMMAND_API_URL</code>{' '}
        to a FastAPI service to switch panels to connected data.
      </p>
    </div>
  )
}
