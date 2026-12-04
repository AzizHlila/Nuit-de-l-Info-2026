import { useState } from 'react'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'

const TARGETS = [
  { id: 'camp', label: 'Return to camp' },
  { id: 'helipad', label: 'Return to helipad' },
]

// The transport mule can be recalled through POST /robots/{id}/rescue. The backend
// rejects the request with 409 when a rescue is already running, which is exactly
// the case the operator should see rather than a silent no-op.
export default function MapRescueControl({ robotId }) {
  const { feedMode, orderRescue, reportError: setBackendError } = useMission()
  const [pending, setPending] = useState(null)
  const [result, setResult] = useState(null)

  if (feedMode !== FEED_MODE.LIVE) return null

  async function order(target) {
    setPending(target)
    setResult(null)
    try {
      const payload = await orderRescue(target, 'Operator recall from the map')
      setResult(payload?.summary ?? `Return to ${target} requested.`)
    } catch (error) {
      setResult(null)
      setBackendError(error)
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <p className="text-sm text-muted">Auto-return</p>
      <div className="flex flex-wrap gap-2">
        {TARGETS.map((target) => (
          <button
            key={target.id}
            type="button"
            onClick={() => order(target.id)}
            disabled={pending !== null}
            className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-panel disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending === target.id ? 'Ordering…' : target.label}
          </button>
        ))}
      </div>
      {result && <p className="text-sm text-safe">{result}</p>}
    </div>
  )
}
