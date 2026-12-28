import { LucideIcon, Inbox } from 'lucide-react'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  compact?: boolean
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  const guidance =
    description ??
    (/found|match/i.test(title)
      ? 'Try adjusting your search or filters.'
      : 'Items will appear here when they are available.')
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        compact
          ? 'flex flex-col items-center justify-center gap-2 px-4 py-6 text-center'
          : 'flex min-h-60 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-6 text-center'
      }
    >
      <Icon className="text-muted-foreground h-8 w-8" aria-hidden="true" />
      <h3 className={compact ? 'text-sm font-semibold' : 'text-lg font-semibold'}>{title}</h3>
      <p className="text-muted-foreground max-w-sm text-sm">{guidance}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
