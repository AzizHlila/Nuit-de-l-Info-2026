import { ICONS } from '../../utils/icons.js'

export default function EmptyState({ icon = 'CircleCheck', title, description }) {
  const Icon = ICONS[icon] ?? ICONS.CircleCheck

  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-6 text-center">
      <Icon aria-hidden="true" className="size-6 text-muted" />
      <p className="text-lg font-semibold text-foreground">{title}</p>
      {description && <p className="max-w-md text-base text-muted">{description}</p>}
    </div>
  )
}
