import { clamp } from '../../utils/format.js'
import { STATUS_STYLES } from '../../utils/status.js'
import { cn } from '../../utils/cn.js'

export default function ProgressBar({ value, label, status = 'info', className }) {
  const percent = clamp(value, 0, 100)
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.info

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-border', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500', style.fill)}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
