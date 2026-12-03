'use client'

import Image from 'next/image'
import { RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { useMissionStatus, useSimulationState } from '@/lib/star-command/hooks'
import { scenarioById } from '@/lib/star-command/scenarios'
import { formatTime, pad2 } from '@/lib/star-command/format'
import { cn } from '@/lib/utils'
import { DataSourceBadge } from './primitives'

export function TopHeader() {
  const { data, isValidating, mutate } = useMissionStatus()
  const status = data?.data
  const connected = status?.connection === 'online'
  const { data: simData } = useSimulationState()
  const scenario = simData?.data.scenario
  const activeScenario = scenario && scenario !== 'baseline' && scenario !== 'normal' ? scenarioById[scenario] : null

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:px-8">
      <div className="flex items-center gap-4">
        <div className="flex flex-col">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Mission</span>
          <span className="text-sm font-semibold tracking-[0.06em] text-foreground md:text-base">
            {status?.missionName ?? 'SEUL DANS LE NAMIB'}
          </span>
        </div>
        <div className="hidden h-8 w-px bg-border sm:block" aria-hidden />
        <div className="hidden flex-col sm:flex">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Mission day</span>
          <span className="font-mono text-sm font-medium tabular text-foreground">
            Day <span className="text-primary">{pad2(status?.day ?? 1)}</span>
            <span className="text-muted-foreground"> / {status?.totalDays ?? 121}</span>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 md:gap-5">
        <div className="hidden items-center gap-2 md:flex">
          <span className="relative flex size-2" aria-hidden>
            {connected && <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-50" />}
            <span className={cn('relative inline-flex size-2 rounded-full', connected ? 'bg-primary' : 'bg-destructive')} />
          </span>
          <span className="font-mono text-xs uppercase tracking-[0.14em] text-foreground">
            {connected ? 'Link online' : 'Link offline'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => mutate()}
          className="flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Refresh synchronization"
        >
          <RefreshCw className={cn('size-3.5', isValidating && 'animate-spin')} />
          <span className="font-mono tabular">
            Sync {status ? `${formatTime(status.lastSync)} UTC` : '--:--'}
          </span>
        </button>

        {activeScenario && (
          <Link
            href="/simulation"
            className={cn(
              'hidden items-center gap-2 rounded-md border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors md:flex',
              activeScenario.severity === 'critical'
                ? 'border-destructive/60 text-destructive hover:bg-destructive/10'
                : 'border-primary/60 text-primary hover:bg-primary/10',
            )}
          >
            <span
              className={cn(
                'size-1.5 animate-pulse rounded-full',
                activeScenario.severity === 'critical' ? 'bg-destructive' : 'bg-primary',
              )}
              aria-hidden
            />
            <span className="sr-only">Simulated scenario running: </span>
            {activeScenario.code} · {activeScenario.shortLabel}
          </Link>
        )}

        {data && <DataSourceBadge source={data.source} />}

        <div className="flex items-center gap-2.5">
          <Image
            src="/images/explorer-avatar.png"
            alt="Stéphane Lévin, explorer"
            width={36}
            height={36}
            className="size-9 rounded-full border border-primary/40 object-cover"
          />
          <div className="hidden flex-col leading-tight xl:flex">
            <span className="text-sm font-medium text-foreground">Stéphane Lévin</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Solo explorer</span>
          </div>
        </div>
      </div>
    </header>
  )
}
