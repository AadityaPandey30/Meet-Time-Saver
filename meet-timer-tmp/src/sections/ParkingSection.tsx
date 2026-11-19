import type { ParkingItemStatus, ParkingItem } from '../types/meeting'
import { formatClock } from '../lib/time'
import { Badge } from '../ui/Badge'
import { Card, EmptyState } from '../ui/Card'
import { useState } from 'react'
import { addParkingItem, removeParkingItem, updateParking } from '../app/commands'

const statusTone: Record<ParkingItemStatus, 'neutral' | 'brand' | 'ok' | 'gentle'> = {
  pending: 'gentle',
  added_to_agenda: 'brand',
  deferred: 'neutral',
  resolved: 'ok',
  discarded: 'neutral',
}

const statusLabel: Record<ParkingItemStatus, string> = {
  pending: 'Pending',
  added_to_agenda: 'On agenda',
  deferred: 'Deferred',
  resolved: 'Resolved',
  discarded: 'Discarded',
}

const ORDER: ParkingItemStatus[] = ['pending', 'added_to_agenda', 'deferred', 'resolved', 'discarded']

export function ParkingSection({
  items,
  now,
  meetingId,
  readOnly = false,
}: {
  items: ParkingItem[]
  now: number
  meetingId: string
  readOnly?: boolean
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const pendingCount = items.filter((item) => item.status === 'pending').length
  const sorted = [...items].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || Date.parse(b.createdAt) - Date.parse(a.createdAt),
  )

  return (
    <Card
      title="Parking lot"
      subtitle="Off-agenda topics captured for later"
      action={<Badge tone={pendingCount ? 'gentle' : 'neutral'}>{pendingCount} pending</Badge>}
    >
      {!readOnly && (
        <form
          className="mb-3 space-y-1.5 rounded-xl bg-surface-sunken p-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!title.trim()) return
            void addParkingItem(meetingId, title.trim(), description.trim() || undefined)
            setTitle('')
            setDescription('')
          }}
        >
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Capture an off-topic item"
            className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500"
          />
          <div className="flex gap-1.5">
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional detail"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500"
            />
            <button type="submit" className="rounded-lg bg-brand-500 px-2.5 py-1.5 text-xs font-medium text-white">
              Park
            </button>
          </div>
        </form>
      )}
      {sorted.length === 0 ? (
        <EmptyState>Nothing parked. Off-topic remarks can be captured here.</EmptyState>
      ) : (
        <ul className="space-y-1.5">
          {sorted.map((item) => (
            <li key={item.id} className="rounded-xl border border-line px-3 py-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-medium text-ink">{item.title}</p>
                {readOnly ? (
                  <Badge tone={statusTone[item.status]}>{statusLabel[item.status]}</Badge>
                ) : (
                  <select
                    value={item.status}
                    onChange={(event) =>
                      void updateParking(meetingId, item.id, event.target.value as ParkingItemStatus, item.agendaItemId)
                    }
                    className="rounded-lg border border-line bg-surface px-1.5 py-1 text-[10px] text-ink"
                  >
                    {ORDER.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel[status]}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {item.description && (
                <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">{item.description}</p>
              )}
              <div className="mt-1 flex items-center justify-between">
                <p className="text-[10px] uppercase tracking-wide text-ink-faint">
                  added {formatClock(now - Date.parse(item.createdAt))} ago
                </p>
                {!readOnly && (
                  <button type="button" onClick={() => void removeParkingItem(meetingId, item.id)} className="text-[10px] font-medium text-danger-700">Delete</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
