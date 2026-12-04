import { STATUS_STYLES } from '../../utils/status.js'
import { cn } from '../../utils/cn.js'

export default function StatusBadge({ status, label, className }) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.standby
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-sm uppercase tracking-wide',
        style.border,
        style.tint,
        style.text,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-2 rounded-full', style.dot)} />
      {label ?? style.label}
    </span>
  )
}
