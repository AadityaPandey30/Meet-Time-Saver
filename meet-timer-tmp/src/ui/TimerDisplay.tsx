import { formatClock } from '../lib/time'
import type { TimerTone } from '../lib/warnings'
import { ProgressBar } from './Progress'

const tones: Record<TimerTone, string> = {
  neutral: 'text-ink',
  gentle: 'text-warn-700',
  urgent: 'text-danger-700',
}

interface TimerProps {
  elapsedMs: number
  remainingMs: number
  progress: number
  tone?: TimerTone
  running?: boolean
  /** Hide the secondary row in the compact overlay. */
  compact?: boolean
  className?: string
}

/**
 * Purely presentational: callers pass values derived from timestamps. Both the
 * overlay and the side panel render this, so the two can never disagree.
 */
export function TimerDisplay({
  elapsedMs,
  remainingMs,
  progress,
  tone = 'neutral',
  running = false,
  compact = false,
  className = '',
}: TimerProps) {
  const over = remainingMs < 0

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`font-mono text-2xl font-semibold tabular-nums tracking-tight ${tones[tone]}`}
            aria-live="off"
          >
            {formatClock(elapsedMs)}
          </span>
          {!running && (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">paused</span>
          )}
        </div>
        <span
          className={`font-mono text-xs font-medium tabular-nums ${over ? 'text-danger-700' : 'text-ink-muted'}`}
        >
          {over ? `${formatClock(-remainingMs)} over` : `${formatClock(remainingMs)} left`}
        </span>
      </div>
      <ProgressBar value={progress} tone={tone} className="mt-2" label="Meeting progress" />
      {!compact && (
        <div className="mt-1 flex justify-between text-[11px] text-ink-faint">
          <span>Elapsed</span>
          <span>{over ? 'Over planned duration' : 'Remaining'}</span>
        </div>
      )}
    </div>
  )
}
