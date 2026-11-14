import type { ActionItem, ActionItemStatus, Decision } from '../types/meeting'
import { Badge } from '../ui/Badge'
import { Card, EmptyState } from '../ui/Card'
import { useState } from 'react'
import { addActionItem, addDecision } from '../app/commands'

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

export function DecisionsSection({
  decisions,
  meetingId,
  readOnly = false,
}: {
  decisions: Decision[]
  meetingId: string
  readOnly?: boolean
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  return (
    <Card title="Decisions" subtitle="Recorded during this meeting" action={<Badge>{decisions.length}</Badge>}>
      {!readOnly && (
        <form
          className="mb-3 space-y-1.5 rounded-xl bg-surface-sunken p-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!title.trim()) return
            void addDecision(meetingId, title.trim(), description.trim() || undefined)
            setTitle('')
            setDescription('')
          }}
        >
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Decision title" className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500" />
          <div className="flex gap-1.5">
            <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional context" className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500" />
            <button type="submit" className="rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-medium text-white">Record</button>
          </div>
        </form>
      )}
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

export function ActionsSection({ actionItems, meetingId, readOnly, onCycleActionStatus }: OutcomesSectionProps & { meetingId: string }) {
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState('')
  const [dueDate, setDueDate] = useState('')
  const open = actionItems.filter((item) => item.status !== 'completed').length

  return (
    <Card
      title="Action items"
      subtitle={`${open} open · ${actionItems.length} total`}
      action={<Badge tone={open ? 'gentle' : 'ok'}>{open} open</Badge>}
    >
      {!readOnly && (
        <form
          className="mb-3 space-y-1.5 rounded-xl bg-surface-sunken p-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!title.trim() || !assignee.trim()) return
            void addActionItem(meetingId, {
              title: title.trim(),
              assigneeName: assignee.trim(),
              dueDate: dueDate || undefined,
            })
            setTitle('')
            setAssignee('')
            setDueDate('')
          }}
        >
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Action item" className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500" />
          <div className="flex gap-1.5">
            <input value={assignee} onChange={(event) => setAssignee(event.target.value)} placeholder="Assignee" className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500" />
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="rounded-lg border border-line bg-surface px-1.5 py-1.5 text-xs text-ink" />
            <button type="submit" className="rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-medium text-white">Add</button>
          </div>
        </form>
      )}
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
