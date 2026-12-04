import Tag from './Tag.jsx'
import { PRIORITY_STYLES } from '../../utils/status.js'
import { cn } from '../../utils/cn.js'

export default function ChecklistItem({ id, label, checked, overdue, priority, dueLabel, onToggle }) {
  const priorityStyle = PRIORITY_STYLES[priority]
  const statusLabel = checked ? 'Done' : overdue ? 'Overdue' : 'Pending'

  return (
    <li className="flex items-start gap-3 py-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={() => onToggle(id)}
        className="mt-1 size-5 shrink-0 accent-accent"
      />
      <div className="min-w-0 flex-1">
        <label
          htmlFor={id}
          className={cn('block cursor-pointer text-base leading-snug', checked ? 'text-muted line-through' : 'text-foreground')}
        >
          {label}
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {priorityStyle && <Tag className={priorityStyle.className}>{priorityStyle.label}</Tag>}
          <Tag className={cn(overdue && !checked && 'border-critical/40 text-critical')}>{statusLabel}</Tag>
          <span className={cn('font-mono text-sm', overdue && !checked ? 'text-critical' : 'text-muted')}>
            Due {dueLabel}
          </span>
        </div>
      </div>
    </li>
  )
}
