import { cn } from '../../utils/cn.js'

export default function Tag({ children, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-border px-2.5 py-0.5 font-mono text-sm uppercase tracking-wide text-muted',
        className,
      )}
    >
      {children}
    </span>
  )
}
