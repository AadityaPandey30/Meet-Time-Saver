import { useEffect, useMemo, useRef, useState } from 'react'
import { restoreSession } from '../app/session'
import { useClockTick } from '../hooks/useClockTick'
import { useMeetingRealtime } from '../hooks/useMeetingRealtime'
import { useDraggable } from '../hooks/useDraggable'
import { currentTopic, meetingElapsedMs, meetingProgress, meetingRemainingMs, topicProgress, topicRemainingMs } from '../lib/time'
import { computeWarnings, toneForRatio } from '../lib/warnings'
import { useMeetingState } from '../store/meetingStore'
import { IconButton } from '../ui/Button'
import { ProgressRing } from '../ui/Progress'
import { TimerDisplay } from '../ui/TimerDisplay'

const EXPAND_EVENT = 'meettime:expand'

function openSidePanel() {
  try {
    chrome.runtime.sendMessage({ type: 'OPEN_SIDE_PANEL' })
  } catch {
    // Not running as an extension (e.g. dev preview) — no-op.
  }
  document.dispatchEvent(new CustomEvent(EXPAND_EVENT))
}

export function OverlayApp() {
  useClockTick()
  const { meeting, now, role } = useMeetingState()
  useMeetingRealtime(meeting?.id ?? null)
  const [minimized, setMinimized] = useState(false)
  const [hidden, setHidden] = useState(false)
  const notifiedWarning = useRef<string | null>(null)

  const drag = useDraggable(minimized ? 96 : 288, minimized ? 44 : 172)

  const warnings = useMemo(() => (meeting ? computeWarnings(meeting, now) : []), [meeting, now])

  useEffect(() => {
    void restoreSession()
  }, [])

  useEffect(() => {
    const warning = warnings.find((entry) => entry.severity === 'urgent')
    if (!warning || notifiedWarning.current === warning.code) return
    notifiedWarning.current = warning.code
    try {
      chrome.runtime.sendMessage({
        type: 'SHOW_NOTIFICATION',
        title: 'MeetTime warning',
        message: warning.message,
      })
    } catch {
      // Browser notifications are unavailable in development previews.
    }
  }, [warnings])

  if (!meeting || hidden) return null

  const topic = currentTopic(meeting)
  const elapsed = meetingElapsedMs(meeting, now)
  const remaining = meetingRemainingMs(meeting, now)
  const progress = meetingProgress(meeting, now)
  const tone = toneForRatio(progress)
  const topicTone = topic ? toneForRatio(topicProgress(topic, now)) : 'neutral'
  const running = meeting.clock.status === 'active'

  return (
    <div
      className="mt-root fixed z-[2147483000] select-none"
      style={{ left: drag.position.x, top: drag.position.y }}
    >
      {minimized ? (
        <button
          type="button"
          onClick={() => setMinimized(false)}
          onPointerDown={drag.onPointerDown}
          onPointerMove={drag.onPointerMove}
          onPointerUp={drag.onPointerUp}
          className={[
            'flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-3 shadow-float',
            tone === 'urgent' ? 'animate-pulse-ring border-danger-400' : '',
          ].join(' ')}
          title="Expand MeetTime"
        >
          <ProgressRing value={progress} tone={tone} size={26} stroke={3} />
          <span className="font-mono text-sm font-semibold tabular-nums text-ink">
            {formatShort(elapsed)}
          </span>
        </button>
      ) : (
        <div className="w-72 overflow-hidden rounded-2xl border border-line bg-surface shadow-float">
          <header
            onPointerDown={drag.onPointerDown}
            onPointerMove={drag.onPointerMove}
            onPointerUp={drag.onPointerUp}
            className="flex cursor-grab items-center justify-between gap-2 border-b border-line bg-surface-sunken px-3 py-1.5 active:cursor-grabbing"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${running ? 'bg-ok-400' : 'bg-ink-faint'}`} />
              <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                {role === 'organizer' ? 'Organizer' : 'Participant'}
              </span>
            </div>
            <div className="flex items-center gap-0.5">
              <IconButton label="Open workspace" onClick={openSidePanel}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M6 3H3v10h10v-3M9 3h4v4M13 3 7 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </IconButton>
              <IconButton label="Minimize" onClick={() => setMinimized(true)}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </IconButton>
              <IconButton label="Hide overlay" onClick={() => setHidden(true)}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </IconButton>
            </div>
          </header>

          <div className="px-3 pb-2.5 pt-2">
            <TimerDisplay
              elapsedMs={elapsed}
              remainingMs={remaining}
              progress={progress}
              tone={tone}
              running={running}
              compact
            />

            <div className="mt-2.5 rounded-xl bg-surface-sunken px-2.5 py-2">
              {topic ? (
                <>
                  <p className="truncate text-[13px] font-semibold text-ink">{topic.title}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        topicTone === 'urgent' ? 'text-danger-700' : topicTone === 'gentle' ? 'text-warn-700' : 'text-ink-muted'
                      }`}
                    >
                      {topicRemainingMs(topic, now) >= 0
                        ? `${formatShort(topicRemainingMs(topic, now))} left`
                        : `${formatShort(-topicRemainingMs(topic, now))} over`}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide text-ink-faint">
                      of {formatShort(topic.allocatedMs)}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-[12px] text-ink-faint">No active topic</p>
              )}
            </div>

            {warnings.length > 0 && (
              <p
                className={`mt-2 line-clamp-2 rounded-lg px-2 py-1 text-[11px] font-medium ${
                  warnings[0].severity === 'urgent'
                    ? 'bg-danger-50 text-danger-700'
                    : 'bg-warn-50 text-warn-700'
                }`}
              >
                {warnings[0].message}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// Overlay uses a terse mm:ss without the hour segment.
function formatShort(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
