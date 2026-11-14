import { formatClock, topicElapsedMs, topicProgress, topicRemainingMs } from '../lib/time'
import type { AgendaItem } from '../types/meeting'
import type { TimerTone } from '../lib/warnings'
import { ProgressBar } from './Progress'

const statusStyles: Record<AgendaItem['status'], { dot: string; label: string }> = {
  pending: { dot: 'bg-line', label: 'Pending' },
  active: { dot: 'bg-brand-500', label: 'In progress' },
  paused: { dot: 'bg-warn-400', label: 'Paused' },
  completed: { dot: 'bg-ok-500', label: 'Done' },
  skipped: { dot: 'bg-ink-faint', label: 'Skipped' },
}

interface AgendaRowProps {
  item: AgendaItem
  now: number
  tone?: TimerTone
  onActivate?: (id: string) => void
  trailing?: React.ReactNode
  draggable?: boolean
  onDragStart?: (id: string) => void
  onDrop?: (id: string) => void
}

export function AgendaRow({
  item,
  now,
  tone = 'neutral',
  onActivate,
  trailing,
  draggable,
  onDragStart,
  onDrop,
}: AgendaRowProps) {
  const active = item.status === 'active' || item.status === 'paused'
  const actual = topicElapsedMs(item, now)
  const delta = actual - item.allocatedMs
  const style = statusStyles[item.status]
  const isInteractive = !!onActivate && item.status !== 'completed' && item.status !== 'skipped'

  return (
    <li
      draggable={draggable}
      onDragStart={() => onDragStart?.(item.id)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={() => onDrop?.(item.id)}
      className={[
        'group rounded-xl border px-3 py-2 transition-colors',
        active ? 'border-brand-200 bg-brand-50/60' : 'border-transparent hover:bg-surface-sunken',
        isInteractive ? 'cursor-pointer' : '',
      ].join(' ')}
      onClick={isInteractive ? () => onActivate!(item.id) : undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-ink">{item.title}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-faint">
              <span>{style.label}</span>
              <span aria-hidden>·</span>
              <span className="tabular-nums">alloc {formatClock(item.allocatedMs)}</span>
              {(item.status === 'completed' || active) && (
                <>
                  <span aria-hidden>·</span>
                  <span className="tabular-nums">actual {formatClock(actual)}</span>
                </>
              )}
              {item.unplanned && (
                <span className="rounded bg-surface-sunken px-1 text-[10px] uppercase tracking-wide">
                  unplanned
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {trailing}
        </div>
      </div>

      {active && (
        <div className="mt-2">
          <ProgressBar value={topicProgress(item, now)} tone={tone} label={`${item.title} progress`} />
          <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-muted">
            {topicRemainingMs(item, now) >= 0
              ? `${formatClock(topicRemainingMs(item, now))} left`
              : `${formatClock(-topicRemainingMs(item, now))} over`}
          </p>
        </div>
      )}

      {(item.status === 'completed' || item.status === 'skipped') && item.allocatedMs > 0 && (
        <p
          className={`mt-1 text-[11px] tabular-nums ${delta > 0 ? 'text-warn-700' : 'text-ok-700'}`}
        >
          {delta > 0 ? `+${formatClock(delta)} over` : `${formatClock(-delta)} saved`}
        </p>
      )}
    </li>
  )
}
