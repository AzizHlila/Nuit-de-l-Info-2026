import { cn } from '../../utils/cn.js'

export default function Panel({ as: Tag = 'section', className, children, ...props }) {
  return (
    <Tag className={cn('rounded-xl border border-border bg-card p-4 sm:p-5', className)} {...props}>
      {children}
    </Tag>
  )
}
