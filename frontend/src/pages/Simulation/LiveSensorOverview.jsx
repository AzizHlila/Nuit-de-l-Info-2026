import MetricCard from '../../components/common/MetricCard.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { readingStatuses } from '../../utils/readingStatus.js'
import { cn } from '../../utils/cn.js'

export default function LiveSensorOverview() {
  const { state, feedMode } = useMission()
  const live = feedMode === FEED_MODE.LIVE
  const { environment, vitals } = state
  const statuses = readingStatuses(environment, vitals)
  const online = state.connection === 'online'

  const readings = [
    { label: 'Ground temperature', value: environment.groundTemp.toFixed(0), unit: '°C', icon: 'Thermometer', status: statuses.groundTemp },
    { label: 'Air temperature', value: environment.airTemp.toFixed(0), unit: '°C', icon: 'SunMedium', status: statuses.airTemp },
    { label: 'Humidity', value: environment.humidity.toFixed(0), unit: '%', icon: 'Droplets', status: statuses.humidity },
    { label: 'Wind speed', value: environment.windSpeed.toFixed(0), unit: 'km/h', icon: 'Wind', status: statuses.windSpeed },
    { label: 'Heart rate', value: vitals.heartRate.toFixed(0), unit: 'bpm', icon: 'HeartPulse', status: statuses.heartRate },
    { label: 'Body temperature', value: vitals.bodyTemp.toFixed(1), unit: '°C', icon: 'Activity', status: statuses.bodyTemp },
  ]

  return (
    <section aria-labelledby="live-readings-heading">
      <SectionHeader
        id="live-readings-heading"
        eyebrow="Live feed"
        title="Sensor readings"
        description={`Values refresh from the ${live ? 'live sensor feed (5 s poll)' : 'simulated feed'}. Trigger a scenario below to change them.`}
        action={
          <p className="flex items-center gap-2 text-base text-muted">
            <span
              aria-hidden="true"
              className={cn('size-2.5 rounded-full', online ? 'animate-pulse bg-safe' : 'bg-critical')}
            />
            {online ? 'Link live' : 'Link frozen'}
          </p>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {readings.map((reading) => (
          <MetricCard
            key={reading.label}
            label={reading.label}
            value={reading.value}
            unit={reading.unit}
            icon={reading.icon}
            status={reading.status}
            dimmed={!online}
          />
        ))}
      </div>
    </section>
  )
}
