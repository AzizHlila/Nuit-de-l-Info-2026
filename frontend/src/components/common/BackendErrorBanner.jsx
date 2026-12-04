import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { ICONS } from '../../utils/icons.js'

// Errors used to be collected and thrown away, so a failed PATCH or a 409 looked
// like "the click did nothing". The banner reports the last backend failure for
// a few seconds, then clears itself (MissionContext owns the timer).
export default function BackendErrorBanner() {
  const { backendError, feedMode, dismissBackendError } = useMission()
  // In mock mode there is no backend to fail: OfflineBanner already explains it.
  if (!backendError || feedMode !== FEED_MODE.LIVE) return null

  const code = backendError.code && backendError.code !== 'network_error' ? backendError.code : null
  const requestId = backendError.requestId ?? null

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 border-b border-critical/40 bg-critical/10 px-4 py-3 text-base text-foreground sm:px-6 lg:px-8"
    >
      <ICONS.TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-critical" />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">Backend request failed.</span> {backendError.message}
        {code && <span className="ml-2 font-mono text-sm text-muted">[{code}]</span>}
        {requestId && <span className="ml-2 font-mono text-sm text-muted">req {requestId.slice(0, 8)}</span>}
      </p>
      <button
        type="button"
        onClick={dismissBackendError}
        className="rounded-md border border-critical/40 px-3 py-1.5 text-sm font-medium text-critical transition-colors hover:bg-critical/10"
      >
        Dismiss
      </button>
    </div>
  )
}
