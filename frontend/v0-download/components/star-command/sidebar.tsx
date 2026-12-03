'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { primaryNav, settingsNav } from './nav-items'

function NavLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  active: boolean
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
      )}
    >
      {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary" aria-hidden />}
      <Icon className={cn('size-4', active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground')} />
      {label}
    </Link>
  )
}

export function Sidebar() {
  const pathname = usePathname()
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="flex size-9 items-center justify-center rounded-lg border border-primary/30 bg-primary/10">
          <svg viewBox="0 0 24 24" className="size-5 text-primary" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <path d="M3 18 L9 9 L13 14 L16 10 L21 18 Z" strokeLinejoin="round" />
            <circle cx="17" cy="5" r="1.6" />
          </svg>
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-bold tracking-[0.08em] text-sidebar-foreground">EXTREME EXPLORER</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Mission Control</span>
        </div>
      </div>

      <nav aria-label="Primary" className="flex flex-1 flex-col gap-1 px-3">
        <span className="px-3 pb-2 pt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
          Operations
        </span>
        {primaryNav.map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} />
        ))}
      </nav>

      <div className="flex flex-col gap-3 border-t border-sidebar-border p-3">
        <NavLink {...settingsNav} active={pathname === settingsNav.href} />
        <p className="px-3 pb-2 font-mono text-[10px] leading-relaxed text-muted-foreground/70">
          Build 0.1 · Frontend demo
        </p>
      </div>
    </aside>
  )
}

export function MobileNav() {
  const pathname = usePathname()
  const items = [...primaryNav, settingsNav]
  return (
    <nav aria-label="Primary" className="flex gap-1 overflow-x-auto border-b border-border px-4 py-2 lg:hidden">
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium',
              active ? 'bg-card text-foreground' : 'text-muted-foreground',
            )}
          >
            <Icon className={cn('size-3.5', active && 'text-primary')} />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
