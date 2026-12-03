'use client'

import { Activity, Flame, HeartPulse, Info, ScanEye } from 'lucide-react'
import { useTelemetry, useVigilance } from '@/lib/star-command/hooks'
import { cn } from '@/lib/utils'
import { Panel, PanelHeader, PanelSkeleton } from '@/components/star-command/primitives'
import { TelemetryChart } from './telemetry-chart'

const heatBands = [
  { label: 'Low', max: 40 },
  { label: 'Moderate', max: 60 },
  { label: 'High', max: 80 },
  { label: 'Extreme', max: 100 },
]

export function PhysiologicalTelemetry() {
  const { data } = useTelemetry()
  const { data: vigilance } = useVigilance()
  if (!data) return <PanelSkeleton className="h-[36rem]" />
  const points = data.data
  const last = points[points.length - 1]
  const bandIndex = heatBands.findIndex((b) => last.heatStressIdx < b.max)
  const band = bandIndex === -1 ? heatBands.length - 1 : bandIndex

  return (
    <Panel aria-labelledby="phys-telemetry-title">
      <PanelHeader
        id="phys-telemetry-title"
        eyebrow="02 · Explorer · vigilance band VB-2"
        title="Physiological Telemetry"
        source={data.source}
      />
      <p className="flex items-start gap-2 border-b border-border bg-panel-raised/50 px-5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span className="text-pretty">
          Demonstration measurements from a simulated wearable feed. Thresholds are monitoring indicators only — they
          are not a medical diagnosis.
        </span>
      </p>
      <div className="grid gap-4 p-5 md:grid-cols-2">
        <TelemetryChart
          title="Body temperature"
          sensor="VB-2 · skin-core estimate"
          icon={HeartPulse}
          unit="°C"
          metric="bodyTempC"
          digits={1}
          data={points}
          thresholds={{ caution: 38, critical: 38.5 }}
        />
        <TelemetryChart
          title="Heat-stress indicator"
          sensor="Composite index · 0–100"
          icon={Flame}
          unit="idx"
          metric="heatStressIdx"
          data={points}
          domain={[0, 100]}
          thresholds={{ caution: 60, critical: 80 }}
          footer={
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-4 gap-1" aria-hidden>
                {heatBands.map((b, i) => (
                  <span
                    key={b.label}
                    className={cn(
                      'h-1.5 rounded-full',
                      i > band ? 'bg-muted' : band >= 3 ? 'bg-destructive' : 'bg-primary',
                    )}
                  />
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {heatBands.map((b, i) => (
                  <span
                    key={b.label}
                    className={cn(
                      'font-mono text-[10px] uppercase tracking-[0.12em]',
                      i === band ? (band >= 3 ? 'text-destructive' : 'text-primary') : 'text-muted-foreground',
                    )}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            </div>
          }
        />
        <TelemetryChart
          title="Physical activity"
          sensor="VB-2 · accelerometer"
          icon={Activity}
          unit="steps / 10 min"
          metric="activitySteps"
          data={points}
          domain={[0, 'auto']}
          thresholds={{ caution: 20, critical: 5, direction: 'below' }}
          footer={
            vigilance && (
              <FooterRow
                label="Inactivity"
                value={`${vigilance.data.inactivityMinutes} min`}
                warn={vigilance.data.inactivityMinutes >= 45}
              />
            )
          }
        />
        <TelemetryChart
          title="Alertness / responsiveness"
          sensor="Check-in reply rate"
          icon={ScanEye}
          unit="%"
          metric="alertnessPct"
          data={points}
          domain={[0, 100]}
          thresholds={{ caution: 75, critical: 50, direction: 'below' }}
          footer={
            vigilance && (
              <FooterRow
                label="Last check-in reply"
                value={`${vigilance.data.responsivenessPct}% · every ${vigilance.data.checkInIntervalMin} min`}
                warn={vigilance.data.responsivenessPct < 50}
              />
            )
          }
        />
      </div>
    </Panel>
  )
}

function FooterRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between border-t border-border pt-3">
      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      <span className={cn('font-mono text-xs font-medium tabular', warn ? 'text-destructive' : 'text-foreground')}>
        {value}
      </span>
    </div>
  )
}
