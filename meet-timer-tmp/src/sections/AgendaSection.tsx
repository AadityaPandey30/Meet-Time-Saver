import type { AgendaItem } from '../types/meeting'
import { formatClock, sortAgenda, topicElapsedMs } from '../lib/time'
import type { TimerTone } from '../lib/warnings'
import { AgendaRow } from '../ui/AgendaRow'
import { Badge } from '../ui/Badge'
import { Card, EmptyState } from '../ui/Card'
import { useState } from 'react'
import { deleteTopic, updateTopic } from '../app/commands'

interface AgendaSectionProps {
  agenda: AgendaItem[]
  now: number
  currentId: string | null
  tone: TimerTone
  readOnly: boolean
  onActivate: (id: string) => void
  meetingId: string
}

export function AgendaSection({ agenda, now, currentId, tone, readOnly, onActivate, meetingId }: AgendaSectionProps) {
  const items = sortAgenda(agenda)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [duration, setDuration] = useState('300')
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
            <li key={item.id} className="rounded-xl">
              {editingId === item.id ? (
                <form
                  className="space-y-1.5 rounded-xl border border-brand-200 bg-brand-50/40 p-2"
                  onSubmit={(event) => {
                    event.preventDefault()
                    if (!title.trim()) return
                    void updateTopic(meetingId, item.id, {
                      title: title.trim(),
                      allocatedDuration: Math.max(0, Math.min(86400, Number(duration) || 300)),
                    })
                    setEditingId(null)
                  }}
                >
                  <input value={title} onChange={(event) => setTitle(event.target.value)} className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs" />
                  <div className="flex gap-1.5">
                    <input type="number" min="0" max="86400" value={duration} onChange={(event) => setDuration(event.target.value)} className="w-24 rounded-lg border border-line bg-surface px-2 py-1.5 text-xs" />
                    <button type="submit" className="rounded-lg bg-brand-500 px-2.5 py-1.5 text-[10px] font-medium text-white">Save</button>
                    <button type="button" onClick={() => setEditingId(null)} className="rounded-lg border border-line px-2.5 py-1.5 text-[10px]">Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="relative">
                  <AgendaRow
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
                  <div className="absolute bottom-1 right-2 flex gap-2">
                    <button type="button" onClick={() => { setEditingId(item.id); setTitle(item.title); setDuration(String(item.allocatedMs / 1000)) }} className="text-[10px] font-medium text-brand-700">Edit</button>
                    <button type="button" onClick={() => void deleteTopic(meetingId, item.id)} className="text-[10px] font-medium text-danger-700">Delete</button>
                  </div>
                </div>
              )}
            </li>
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
