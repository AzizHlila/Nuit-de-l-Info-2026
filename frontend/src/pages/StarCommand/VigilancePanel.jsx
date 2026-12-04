import { useEffect, useState } from 'react'
import Panel from '../../components/common/Panel.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { api } from '../../services/apiClient.js'
import { formatClock, formatElapsed } from '../../utils/format.js'
import { VIGILANCE_POLL_MS } from '../../services/liveTelemetryFeed.js'

const LEVEL_STATUS = { nominal: 'nominal', elevated: 'warning', critical: 'critical' }

// Remote life assistance: the explorer checks in, and HQ watches how long ago
// that was. GET /health/vigilance drives the readout; POST /health/checkins is
// the one write the explorer can make from this screen.
export default function VigilancePanel() {
  const { feedMode, checkin, reportError: setBackendError } = useMission()
  const live = feedMode === FEED_MODE.LIVE
  const [vigilance, setVigilance] = useState(null)
  const [pending, setPending] = useState(null)

  useEffect(() => {
    if (!live) return undefined
    let cancelled = false
    let timerId = null

    async function load() {
      try {
        const payload = await api.health.vigilance()
        if (!cancelled) setVigilance(payload)
      } catch (error) {
        if (!cancelled) setBackendError(error)
      } finally {
        if (!cancelled) timerId = setTimeout(load, VIGILANCE_POLL_MS)
      }
    }

    load()
    return () => {
      cancelled = true
      if (timerId !== null) clearTimeout(timerId)
    }
  }, [live, setBackendError])

  async function submit(kind) {
    setPending(kind)
    try {
      // POST /health/checkins answers with the recorded check-in plus the updated
      // vigilance fields, not the whole vigilance document, so merge rather than
      // replace — otherwise the readout blanks out until the next poll.
      const record = await checkin(kind)
      setVigilance((previous) => ({
        ...previous,
        ...(record?.vigilance ?? {}),
        last_checkin_at: record?.at ?? previous?.last_checkin_at,
        summary: kind === 'ok' ? 'Explorer confirmed OK.' : 'Explorer requested help via check-in.',
      }))
    } catch (error) {
      setBackendError(error)
    } finally {
      setPending(null)
    }
  }

  const level = vigilance?.level ?? 'nominal'
  const minutesSince = vigilance?.minutes_since_checkin

  return (
    <section aria-labelledby="vigilance-heading">
      <SectionHeader
        id="vigilance-heading"
        eyebrow="Remote life assistance"
        title="Vigilance check-in"
        description="The explorer confirms they are OK. HQ is notified automatically when check-ins stop."
      />
      <Panel className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={LEVEL_STATUS[level] ?? 'info'} label={level} />
            <p className="text-base text-muted">
              Last check-in{' '}
              {typeof minutesSince === 'number' ? (
                <span className="font-mono text-foreground">{formatElapsed(minutesSince)}</span>
              ) : (
                <span className="font-mono text-muted">unknown</span>
              )}
            </p>
          </div>
          {vigilance?.last_checkin_at && (
            <p className="font-mono text-sm text-muted">{formatClock(vigilance.last_checkin_at, { seconds: true })}</p>
          )}
        </div>

        {vigilance?.summary && <p className="text-base leading-relaxed text-muted">{vigilance.summary}</p>}

        {!live ? (
          <p className="text-base text-muted">
            Check-ins need the backend. Start the API to enable this control.
          </p>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => submit('ok')}
              className="rounded-md border border-safe/40 px-4 py-2 text-base font-medium text-safe transition-colors hover:bg-safe/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending === 'ok' ? 'Sending…' : 'I am OK'}
            </button>
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => submit('help')}
              className="rounded-md border border-critical/40 px-4 py-2 text-base font-medium text-critical transition-colors hover:bg-critical/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending === 'help' ? 'Sending…' : 'Request help'}
            </button>
          </div>
        )}
      </Panel>
    </section>
  )
}
