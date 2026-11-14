import type { AgendaItem } from '../types/meeting'
import { formatClock, sortAgenda, topicElapsedMs } from '../lib/time'
import type { TimerTone } from '../lib/warnings'
import { AgendaRow } from '../ui/AgendaRow'
import { Badge } from '../ui/Badge'
import { Card, EmptyState } from '../ui/Card'

interface AgendaSectionProps {
  agenda: AgendaItem[]
  now: number
  currentId: string | null
  tone: TimerTone
  readOnly: boolean
  onActivate: (id: string) => void
}

export function AgendaSection({ agenda, now, currentId, tone, readOnly, onActivate }: AgendaSectionProps) {
  const items = sortAgenda(agenda)
  const done = items.filter((item) => item.status === 'completed' || item.status === 'skipped').length
  const allocated = items.reduce((sum, item) => sum + item.allocatedMs, 0)
  const actual = items.reduce((sum, item) => sum + topicElapsedMs(item, now), 0)

  return (
    <Card
      title="Agenda"
      subtitle={`${done} of ${items.length} settled · ${formatClock(actual)} of ${formatClock(allocated)} used`}
      action={<Badge tone="brand">{items.length} topics</Badge>}
    >
      {items.length === 0 ? (
        <EmptyState>No agenda topics yet.</EmptyState>
      ) : (
        <ul className="space-y-1">
          {items.map((item) => (
            <AgendaRow
              key={item.id}
              item={item}
              now={now}
              tone={item.id === currentId ? tone : 'neutral'}
              onActivate={readOnly ? undefined : onActivate}
              trailing={
                item.status === 'active' ? (
                  <Badge tone={tone === 'urgent' ? 'urgent' : 'brand'}>now</Badge>
                ) : item.unplanned ? (
                  <Badge tone="gentle">unplanned</Badge>
                ) : null
              }
            />
          ))}
        </ul>
      )}
      {!readOnly && (
        <p className="mt-2 text-[11px] text-ink-faint">
          Click a pending topic to switch to it. Editing and reordering arrive with the Phase 3 store.
        </p>
      )}
    </Card>
  )
}
