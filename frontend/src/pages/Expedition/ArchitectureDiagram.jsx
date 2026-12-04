import SectionHeader from '../../components/common/SectionHeader.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { useMissionSummary } from '../../hooks/useMissionSummary.js'
import { useNow } from '../../hooks/useNow.js'
import { ARCHITECTURE_NODES } from '../../data/expedition.js'
import { ICONS } from '../../utils/icons.js'
import { STATUS_STYLES } from '../../utils/status.js'
import { cn } from '../../utils/cn.js'

const HUB_ID = 'hq'
const RING_RADIUS_PERCENT = 36

function resolveNodeStatus(node, { state, summary, online }) {
  if (node.subsystem) return state.subsystems[node.subsystem]?.status ?? 'standby'
  if (node.source === 'vitals') return summary.alertness.status
  if (node.source === 'environment') return summary.heatRisk.status
  if (node.source === 'connection') return online ? 'nominal' : 'offline'
  return 'standby'
}

function ringPosition(index, count) {
  const angle = ((-90 + (index * 360) / count) * Math.PI) / 180
  return {
    x: 50 + RING_RADIUS_PERCENT * Math.cos(angle),
    y: 50 + RING_RADIUS_PERCENT * Math.sin(angle),
  }
}

function NodeCard({ node, className, style, emphasized = false }) {
  const Icon = node.Icon
  return (
    <div
      style={style}
      className={cn(
        'flex flex-col items-center gap-2 rounded-lg border bg-panel p-3 text-center',
        emphasized ? 'border-accent' : 'border-border',
        className,
      )}
    >
      <Icon aria-hidden="true" className={cn('size-6', STATUS_STYLES[node.status]?.text)} />
      <p className="text-base font-medium text-foreground">{node.label}</p>
      <StatusBadge status={node.status} />
    </div>
  )
}

export default function ArchitectureDiagram() {
  const { state } = useMission()
  const now = useNow(15000)
  const summary = useMissionSummary(now)
  const online = state.connection === 'online'

  const nodes = ARCHITECTURE_NODES.map((node) => ({
    ...node,
    Icon: ICONS[node.icon],
    status: resolveNodeStatus(node, { state, summary, online }),
  }))
  const hub = nodes.find((node) => node.id === HUB_ID)
  const spokes = nodes.filter((node) => node.id !== HUB_ID)

  return (
    <section aria-labelledby="architecture-heading">
      <SectionHeader
        id="architecture-heading"
        eyebrow="System architecture"
        title="How the pieces connect"
        description="Every node reads from the shared mission state, so its status matches the rest of the console."
      />

      <div className="relative mx-auto hidden aspect-square w-full max-w-[40rem] md:block">
        <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 size-full">
          {spokes.map((node, index) => {
            const { x, y } = ringPosition(index, spokes.length)
            return (
              <line key={node.id} x1="50" y1="50" x2={x} y2={y} className="stroke-border" strokeWidth="0.4" />
            )
          })}
        </svg>

        <NodeCard
          node={hub}
          emphasized
          className="absolute top-1/2 left-1/2 w-40 -translate-x-1/2 -translate-y-1/2"
        />

        {spokes.map((node, index) => {
          const { x, y } = ringPosition(index, spokes.length)
          return (
            <NodeCard
              key={node.id}
              node={node}
              style={{ left: `${x}%`, top: `${y}%` }}
              className="absolute w-36 -translate-x-1/2 -translate-y-1/2"
            />
          )
        })}
      </div>

      <ul className="grid grid-cols-2 gap-3 md:hidden">
        {nodes.map((node) => (
          <li key={node.id}>
            <NodeCard node={node} emphasized={node.id === HUB_ID} className="h-full" />
          </li>
        ))}
      </ul>
    </section>
  )
}
