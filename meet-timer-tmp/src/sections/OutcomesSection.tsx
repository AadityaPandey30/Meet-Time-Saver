import type { ActionItem, ActionItemStatus, Decision } from '../types/meeting'
import { Badge } from '../ui/Badge'
import { Card, EmptyState } from '../ui/Card'

const actionTone: Record<ActionItemStatus, 'neutral' | 'brand' | 'ok'> = {
  pending: 'neutral',
  in_progress: 'brand',
  completed: 'ok',
}

const actionLabel: Record<ActionItemStatus, string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
}

interface OutcomesSectionProps {
  decisions: Decision[]
  actionItems: ActionItem[]
  readOnly: boolean
  onCycleActionStatus?: (id: string, next: ActionItemStatus) => void
}

const NEXT_STATUS: Record<ActionItemStatus, ActionItemStatus> = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: 'pending',
}

export function DecisionsSection({ decisions }: { decisions: Decision[] }) {
  return (
    <Card title="Decisions" subtitle="Recorded during this meeting" action={<Badge>{decisions.length}</Badge>}>
      {decisions.length === 0 ? (
        <EmptyState>No decisions recorded yet.</EmptyState>
      ) : (
        <ul className="space-y-1.5">
          {decisions.map((decision) => (
            <li key={decision.id} className="rounded-xl border border-line px-3 py-2">
              <p className="text-[13px] font-medium text-ink">{decision.title}</p>
              {decision.description && (
                <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">{decision.description}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function ActionsSection({ actionItems, readOnly, onCycleActionStatus }: OutcomesSectionProps) {
  const open = actionItems.filter((item) => item.status !== 'completed').length

  return (
    <Card
      title="Action items"
      subtitle={`${open} open · ${actionItems.length} total`}
      action={<Badge tone={open ? 'gentle' : 'ok'}>{open} open</Badge>}
    >
      {actionItems.length === 0 ? (
        <EmptyState>No action items yet.</EmptyState>
      ) : (
        <ul className="space-y-1.5">
          {actionItems.map((item) => (
            <li key={item.id} className="rounded-xl border border-line px-3 py-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-medium text-ink">{item.title}</p>
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => onCycleActionStatus?.(item.id, NEXT_STATUS[item.status])}
                  className={readOnly ? 'cursor-default' : 'cursor-pointer'}
                >
                  <Badge tone={actionTone[item.status]}>{actionLabel[item.status]}</Badge>
                </button>
              </div>
              {item.description && (
                <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">{item.description}</p>
              )}
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-faint">
                <span className="font-medium text-ink-muted">{item.assignee}</span>
                <span aria-hidden>·</span>
                <span>due {item.dueDate}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
