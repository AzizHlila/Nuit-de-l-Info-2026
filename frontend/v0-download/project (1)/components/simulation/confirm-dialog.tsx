'use client'

import { useEffect, useId, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  destructive?: boolean
  onConfirm: () => void
  children?: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descId = useId()

  // Native <dialog> must be opened imperatively to get the top layer, focus trap and Esc handling.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={() => onOpenChange(false)}
      onClick={(e) => {
        if (e.target === ref.current) onOpenChange(false)
      }}
      className="m-auto w-[min(92vw,30rem)] rounded-xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-background/80 backdrop:backdrop-blur-sm"
    >
      <div className={cn('h-1 w-full', destructive ? 'bg-destructive' : 'bg-primary')} aria-hidden />
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-lg',
              destructive ? 'bg-destructive/15 text-destructive' : 'bg-primary/15 text-primary',
            )}
            aria-hidden
          >
            <AlertTriangle className="size-4" />
          </span>
          <div className="flex flex-col gap-1.5">
            <h2 id={titleId} className="text-base font-semibold tracking-tight text-foreground text-balance">
              {title}
            </h2>
            <p id={descId} className="text-sm leading-relaxed text-muted-foreground text-pretty">
              {description}
            </p>
          </div>
        </div>
        {children}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => onOpenChange(false)}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm()
              onOpenChange(false)
            }}
            className={cn(
              'rounded-md px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] transition-opacity hover:opacity-90',
              destructive ? 'bg-destructive text-destructive-foreground' : 'bg-primary text-primary-foreground',
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}
