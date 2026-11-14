import type { ParkingItemStatus, ParkingItem } from '../types/meeting'
import { formatClock } from '../lib/time'
import { Badge } from '../ui/Badge'
import { Card, EmptyState } from '../ui/Card'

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

export function ParkingSection({ items, now }: { items: ParkingItem[]; now: number }) {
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
      {sorted.length === 0 ? (
        <EmptyState>Nothing parked. Off-topic remarks can be captured here.</EmptyState>
      ) : (
        <ul className="space-y-1.5">
          {sorted.map((item) => (
            <li key={item.id} className="rounded-xl border border-line px-3 py-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-medium text-ink">{item.title}</p>
                <Badge tone={statusTone[item.status]}>{statusLabel[item.status]}</Badge>
              </div>
              {item.description && (
                <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">{item.description}</p>
              )}
              <p className="mt-1 text-[10px] uppercase tracking-wide text-ink-faint">
                added {formatClock(now - Date.parse(item.createdAt))} ago
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
