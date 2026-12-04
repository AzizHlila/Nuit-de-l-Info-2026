import { useCallback, useEffect, useState } from 'react'
import Panel from '../../components/common/Panel.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { api } from '../../services/apiClient.js'
import { formatDateTime } from '../../utils/format.js'

const REPORT_STATUS = { sent: 'nominal', queued: 'info', failed: 'critical' }
const LEVEL_STATUS = { nominal: 'nominal', elevated: 'warning', critical: 'critical' }

// Transmission to Star Command HQ: the latest report, the recent history, and the
// one write a person can make from the console — "transmit now".
export default function HqUplink() {
  const { feedMode, reportError: setBackendError } = useMission()
  const live = feedMode === FEED_MODE.LIVE
  const [reports, setReports] = useState([])
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState(null)

  const load = useCallback(async () => {
    if (!live) return
    try {
      const payload = await api.hq.reports({ limit: 5 })
      setReports(payload.items ?? [])
    } catch (error) {
      setBackendError(error)
    }
  }, [live, setBackendError])

  useEffect(() => {
    load()
  }, [load])

  async function transmit() {
    setPending(true)
    setNotice(null)
    try {
      const report = await api.hq.transmit('satellite', 'Manual transmission from the console.')
      setNotice(`${report.id} queued on ${report.channel}.`)
      await load()
    } catch (error) {
      setBackendError(error)
    } finally {
      setPending(false)
    }
  }

  const latest = reports[0] ?? null

  return (
    <section aria-labelledby="hq-heading">
      <SectionHeader
        id="hq-heading"
        eyebrow="Star Command uplink"
        title="HQ transmission"
        description="Hourly status reports to mission control. Transmissions queue on the satellite link."
      />
      <Panel className="flex flex-col gap-4">
        {!live ? (
          <p className="text-base text-muted">
            HQ reports need the backend. Start the API to see the transmission log.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {latest ? (
                  <>
                    <StatusBadge
                      status={REPORT_STATUS[latest.status] ?? 'info'}
                      label={`Latest ${latest.status}`}
                    />
                    <StatusBadge
                      status={LEVEL_STATUS[latest.vigilance_level] ?? 'info'}
                      label={`Vigilance ${latest.vigilance_level}`}
                    />
                  </>
                ) : (
                  <p className="text-base text-muted">No reports yet.</p>
                )}
              </div>
              <button
                type="button"
                onClick={transmit}
                disabled={pending}
                className="rounded-md border border-accent px-4 py-2 text-base font-medium text-accent transition-colors hover:bg-accent hover:text-background disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? 'Transmitting…' : 'Transmit status now'}
              </button>
            </div>

            {notice && <p className="text-base text-safe">{notice}</p>}

            {latest && (
              <div className="rounded-lg border border-border bg-panel p-4">
                <p className="text-sm uppercase tracking-wide text-muted">Last report</p>
                <p className="mt-1 text-base text-foreground">{latest.summary}</p>
                <p className="mt-1 font-mono text-sm text-muted">
                  {formatDateTime(latest.generated_at)} · {latest.channel}
                </p>
              </div>
            )}

            <div>
              <h3 className="text-lg font-semibold text-foreground">Recent transmissions</h3>
              <ul className="mt-2 divide-y divide-border">
                {reports.map((report) => (
                  <li key={report.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <p className="text-base text-foreground">{report.summary}</p>
                      <p className="font-mono text-sm text-muted">
                        {report.id} · {formatDateTime(report.generated_at)} · {report.channel}
                      </p>
                    </div>
                    <StatusBadge status={REPORT_STATUS[report.status] ?? 'info'} label={report.status} />
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </Panel>
    </section>
  )
}
