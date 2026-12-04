import SectionHeader from '../../components/common/SectionHeader.jsx'
import TelemetryChart from '../../components/common/TelemetryChart.jsx'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { CHART_COLORS } from '../../utils/theme.js'

const CHARTS = [
  { key: 'groundTemp', title: 'Ground temperature', unit: '°C' },
  { key: 'airTemp', title: 'Air temperature', unit: '°C' },
  { key: 'humidity', title: 'Humidity', unit: '%' },
  { key: 'windSpeed', title: 'Wind speed', unit: 'km/h' },
  { key: 'heartRate', title: 'Heart rate', unit: 'bpm' },
  { key: 'bodyTemp', title: 'Body temperature', unit: '°C' },
]

export default function TelemetryCharts() {
  const { state, feedMode } = useMission()
  const live = feedMode === FEED_MODE.LIVE

  return (
    <section aria-labelledby="trends-heading">
      <SectionHeader
        id="trends-heading"
        eyebrow="History"
        title="Telemetry trends"
        description={`The last ${state.history.length} readings from the ${live ? 'live sensor' : 'simulated'} feed.`}
      />
      <div className="grid gap-4 md:grid-cols-2">
        {CHARTS.map((chart) => (
          <TelemetryChart
            key={chart.key}
            title={chart.title}
            unit={chart.unit}
            data={state.history}
            series={[{ key: chart.key, label: chart.title, color: CHART_COLORS[chart.key] }]}
          />
        ))}
      </div>
    </section>
  )
}
