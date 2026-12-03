'use client'

import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { readinessTone } from '@/lib/star-command/readiness'
import { cn } from '@/lib/utils'
import { LevelBar, Panel, PanelHeader, RadialGauge, toneText } from '@/components/star-command/primitives'
import { useProtocols } from './protocols-provider'

export function ReadinessPanel() {
  const { readiness: r, source, state } = useProtocols()
  const gearTone = readinessTone(r.gearReadiness)
  const verdict =
    r.missing.length === 0 && r.gearReadiness >= 80 ? 'GO' : r.gearReadiness >= 50 ? 'CONDITIONAL' : 'NO-GO'
  const templateName = state.templates.find((t) => t.id === state.activeTemplateId)?.name

  const rows = [
    { label: 'Equipment packed', value: r.packedPct, display: `${r.packedPct}%` },
    {
      label: 'Battery readiness',
      value: r.batteryPct,
      display: `${r.batteryPct}%`,
      note: `Spares packed ${r.batteryGearPct}% · fleet charge ${r.fleetChargePct}%`,
    },
    {
      label: 'Required connectors',
      value: r.connectorsTotal ? Math.round((r.connectorsPacked / r.connectorsTotal) * 100) : 100,
      display: `${r.connectorsPacked}/${r.connectorsTotal}`,
    },
    { label: 'Protocols complete', value: r.protocolPct, display: `${r.protocolPct}%` },
    { label: 'Maintenance complete', value: r.maintenancePct, display: `${r.maintenancePct}%` },
  ]

  return (
    <Panel aria-labelledby="readiness-title" className="xl:sticky xl:top-24">
      <PanelHeader id="readiness-title" eyebrow="04 · Readiness" title="Operational Readiness" source={source} />

      <div className="flex items-center gap-5 border-b border-border px-5 py-5">
        <RadialGauge
          value={r.gearReadiness}
          tone={gearTone}
          size={104}
          label="Expedition readiness"
          valueLabel={`${r.gearReadiness}%`}
        />
        <div className="flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Expedition readiness
          </span>
          <span className={cn('font-mono text-2xl font-semibold tracking-[0.08em]', toneText[gearTone])}>{verdict}</span>
          <span className="text-sm text-muted-foreground">{templateName}</span>
        </div>
      </div>

      <ul className="flex flex-col gap-4 px-5 py-5">
        {rows.map((row) => {
          const tone = readinessTone(row.value)
          return (
            <li key={row.label} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm text-foreground">{row.label}</span>
                <span className={cn('font-mono text-sm font-semibold tabular', toneText[tone])}>{row.display}</span>
              </div>
              <LevelBar value={row.value} tone={tone} />
              {row.note && <span className="font-mono text-[11px] text-muted-foreground">{row.note}</span>}
            </li>
          )
        })}
      </ul>

      <div className="flex flex-col gap-3 border-t border-border px-5 py-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Missing equipment</span>
          <span
            className={cn(
              'font-mono text-sm font-semibold tabular',
              r.missing.length ? 'text-destructive' : 'text-foreground',
            )}
          >
            {r.missing.length}
          </span>
        </div>
        {r.missing.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-foreground">
            <CheckCircle2 className="size-4 text-primary" aria-hidden />
            All required equipment is packed.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {r.missing.map((item) => (
              <li key={item.id} className="flex items-start gap-2 text-sm text-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                <span>
                  {item.name}{' '}
                  <span className="font-mono text-xs text-muted-foreground">
                    × {item.quantity} {item.unit}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}
