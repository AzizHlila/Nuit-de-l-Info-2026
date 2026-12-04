import ChecklistItem from '../../components/common/ChecklistItem.jsx'
import Panel from '../../components/common/Panel.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { ICONS } from '../../utils/icons.js'
import { formatDateTime } from '../../utils/format.js'
import { dueDateFor, isTaskOverdue } from '../../utils/readiness.js'

export default function TaskGroups({ groups, now }) {
  const { state, toggleTask } = useMission()

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {groups.map((group) => {
        const Icon = ICONS[group.icon] ?? ICONS.ClipboardCheck
        const completed = group.tasks.filter((task) => state.taskStatus[task.id]).length
        const headingId = `${group.id}-group-title`

        return (
          <Panel as="article" key={group.id} aria-labelledby={headingId} className="flex flex-col">
            <header className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <Icon aria-hidden="true" className="size-5 shrink-0 text-muted" />
                <h3 id={headingId} className="truncate text-lg font-semibold text-foreground">
                  {group.title}
                </h3>
              </div>
              <span className="font-mono text-base tabular-nums text-muted">
                {completed}/{group.tasks.length}
              </span>
            </header>
            <ul className="mt-2 divide-y divide-border">
              {group.tasks.map((task) => {
                const checked = Boolean(state.taskStatus[task.id])
                return (
                  <ChecklistItem
                    key={task.id}
                    id={task.id}
                    label={task.label}
                    checked={checked}
                    overdue={isTaskOverdue(task, checked, now)}
                    priority={task.priority}
                    dueLabel={formatDateTime(dueDateFor(task, now))}
                    onToggle={toggleTask}
                  />
                )
              })}
            </ul>
          </Panel>
        )
      })}
    </div>
  )
}
