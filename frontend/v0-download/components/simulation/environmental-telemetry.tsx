'use client'

import { Droplets, Mountain, Thermometer, Wind } from 'lucide-react'
import { useTelemetry } from '@/lib/star-command/hooks'
import { Panel, PanelHeader, PanelSkeleton } from '@/components/star-command/primitives'
import { TelemetryChart } from './telemetry-chart'

export function EnvironmentalTelemetry() {
  const { data } = useTelemetry()
  if (!data) return <PanelSkeleton className="h-[36rem]" />
  const points = data.data

  return (
    <Panel aria-labelledby="env-telemetry-title">
      <PanelHeader
        id="env-telemetry-title"
        eyebrow="01 · Environment · last 6 h"
        title="Environmental Telemetry"
        source={data.source}
      />
      <div className="grid gap-4 p-5 md:grid-cols-2">
        <TelemetryChart
          title="Ground temperature"
          sensor="WS-1 · surface IR probe"
          icon={Mountain}
          unit="°C"
          metric="groundTempC"
          digits={1}
          data={points}
          thresholds={{ caution: 60, critical: 68 }}
        />
        <TelemetryChart
          title="Air temperature"
          sensor="WS-1 · 1.5 m shielded"
          icon={Thermometer}
          unit="°C"
          metric="airTempC"
          digits={1}
          data={points}
          thresholds={{ caution: 40, critical: 45 }}
        />
        <TelemetryChart
          title="Relative humidity"
          sensor="WS-1 · hygrometer"
          icon={Droplets}
          unit="%"
          metric="humidityPct"
          digits={1}
          data={points}
          domain={[0, 'auto']}
        />
        <TelemetryChart
          title="Wind speed"
          sensor="AN-1 · cup anemometer"
          icon={Wind}
          unit="km/h"
          metric="windKmh"
          digits={1}
          data={points}
          domain={[0, 'auto']}
          thresholds={{ caution: 40, critical: 65 }}
        />
      </div>
    </Panel>
  )
}
