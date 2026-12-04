import MetricCard from '../../components/common/MetricCard.jsx'
import ProgressBar from '../../components/common/ProgressBar.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { readingStatuses } from '../../utils/readingStatus.js'

export default function EnvironmentTelemetry({ summary }) {
  const { state } = useMission()
  const { environment, vitals } = state
  const statuses = readingStatuses(environment, vitals)
  const dimmed = state.connection !== 'online'

  return (
    <section aria-labelledby="environment-heading">
      <SectionHeader id="environment-heading" eyebrow="Environment" title="Conditions at camp" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          label="Ground temperature"
          value={environment.groundTemp.toFixed(0)}
          unit="°C"
          icon="Thermometer"
          status={statuses.groundTemp}
          detail="Surface exposure"
          dimmed={dimmed}
        />
        <MetricCard
          label="Air temperature"
          value={environment.airTemp.toFixed(0)}
          unit="°C"
          icon="SunMedium"
          status={statuses.airTemp}
          detail="Ambient air"
          dimmed={dimmed}
        />
        <MetricCard
          label="Humidity"
          value={environment.humidity.toFixed(0)}
          unit="%"
          icon="Droplets"
          status={statuses.humidity}
          detail="Relative humidity"
          dimmed={dimmed}
        />
        <MetricCard
          label="Wind and visibility"
          value={environment.windSpeed.toFixed(0)}
          unit="km/h"
          icon="Wind"
          status={statuses.windSpeed}
          detail={`Visibility ${environment.visibilityKm.toFixed(1)} km`}
          dimmed={dimmed}
        />
        <MetricCard
          label="Weather condition"
          value={<span className="text-2xl sm:text-3xl">{environment.condition}</span>}
          icon="CloudSun"
          status={statuses.condition}
          detail={environment.condition === 'Clear' ? 'No active weather hazard' : 'Weather hazard in effect'}
          dimmed={dimmed}
        />
        <MetricCard
          label="Heatstroke risk"
          value={summary.heatRisk.label}
          icon="Activity"
          status={summary.heatRisk.status}
          detail={`Index ${summary.heatIndex} / 100`}
          dimmed={dimmed}
        >
          <ProgressBar value={summary.heatIndex} label="Heatstroke risk index" status={summary.heatRisk.status} />
        </MetricCard>
      </div>
    </section>
  )
}
