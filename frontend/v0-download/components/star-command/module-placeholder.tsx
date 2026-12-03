import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Panel } from './primitives'

export function ModulePlaceholder({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <Panel className="items-start gap-4 p-8">
      <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</span>
      <h1 className="text-2xl font-semibold tracking-tight text-foreground text-balance">{title}</h1>
      <p className="max-w-xl text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
      <Link
        href="/"
        className="mt-2 flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm text-foreground hover:bg-muted"
      >
        <ArrowLeft className="size-4" /> Back to Star Command
      </Link>
    </Panel>
  )
}
