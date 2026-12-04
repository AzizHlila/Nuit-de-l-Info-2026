import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Panel from './Panel.jsx'
import { CHART_COLORS } from '../../utils/theme.js'
import { formatClock } from '../../utils/format.js'

const AXIS_TICK = { fill: CHART_COLORS.axis, fontSize: 14, fontFamily: 'JetBrains Mono, monospace' }

export default function TelemetryChart({ title, unit, data, series }) {
  const chartData = data.map((point) => ({ ...point, label: formatClock(point.time) }))

  return (
    <Panel as="figure" className="flex flex-col gap-3 p-4">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-lg font-semibold text-foreground">{title}</span>
        <span className="font-mono text-sm text-muted">{unit}</span>
      </figcaption>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" stroke={CHART_COLORS.axis} tick={AXIS_TICK} tickLine={false} minTickGap={28} />
            <YAxis stroke={CHART_COLORS.axis} tick={AXIS_TICK} width={48} domain={['auto', 'auto']} />
            <Tooltip
              contentStyle={{
                backgroundColor: CHART_COLORS.tooltipBackground,
                border: `1px solid ${CHART_COLORS.grid}`,
                borderRadius: 8,
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 14,
              }}
              labelStyle={{ color: CHART_COLORS.axis }}
            />
            {series.map((line) => (
              <Line
                key={line.key}
                type="monotone"
                dataKey={line.key}
                name={line.label}
                stroke={line.color}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
