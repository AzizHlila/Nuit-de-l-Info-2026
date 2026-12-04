import Panel from '../../components/common/Panel.jsx'
import ProgressBar from '../../components/common/ProgressBar.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { MISSION } from '../../data/mission.js'
import { formatClock, formatElapsed } from '../../utils/format.js'
import { MISSION_STATUS_LABELS } from '../../utils/status.js'

export default function ExplorerStatusBanner({ summary }) {
  const { state } = useMission()
  const { stateMeta } = summary
  const progress = (state.missionDay / MISSION.durationDays) * 100
  const online = state.connection === 'online'

  return (
    <Panel aria-labelledby="explorer-status-title" className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-center">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={stateMeta.status} label={stateMeta.label} />
          <StatusBadge
            status={summary.overallStatus}
            label={`Mission ${MISSION_STATUS_LABELS[summary.overallStatus]}`}
          />
        </div>
        <div>
          <h2 id="explorer-status-title" className="text-3xl font-semibold text-foreground sm:text-4xl">
            {MISSION.explorer}
          </h2>
          <p className="mt-1 text-lg text-muted">
            {stateMeta.activity} · {MISSION.camp}
          </p>
        </div>
        <div>
          <div className="flex justify-between font-mono text-base text-muted">
            <span>
              Day {state.missionDay} of {MISSION.durationDays}
            </span>
            <span>{Math.round(progress)}%</span>
          </div>
          <ProgressBar value={progress} label="Expedition progress" status="info" className="mt-2" />
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-border bg-panel p-4">
          <dt className="text-base text-muted">Last sync</dt>
          <dd className="mt-1 font-mono text-xl tabular-nums text-foreground">
            {formatClock(state.lastSync, { seconds: true })}
          </dd>
        </div>
        <div className="rounded-lg border border-border bg-panel p-4">
          <dt className="text-base text-muted">Last movement</dt>
          <dd className="mt-1 text-xl text-foreground">{formatElapsed(summary.minutesInactive)}</dd>
        </div>
        <div className="rounded-lg border border-border bg-panel p-4">
          <dt className="text-base text-muted">Open alerts</dt>
          <dd className="mt-1 font-mono text-xl tabular-nums text-foreground">{summary.openAlertCount}</dd>
        </div>
        <div className="rounded-lg border border-border bg-panel p-4">
          <dt className="text-base text-muted">Telemetry link</dt>
          <dd className="mt-1 text-xl text-foreground">{online ? 'Live' : 'Frozen'}</dd>
        </div>
      </dl>
    </Panel>
  )
}
