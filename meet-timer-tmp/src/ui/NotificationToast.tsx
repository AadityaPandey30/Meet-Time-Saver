import type { Warning } from '../types/meeting'
import { useEffect, useState } from 'react'

/**
 * In-UI notification stack. Phase 6 mirrors these into chrome.notifications;
 * keeping the presentation here means one source of truth for copy.
 */
export function NotificationToast({ warnings, onDismiss }: { warnings: Warning[]; onDismiss?: () => void }) {
  const [dismissed, setDismissed] = useState<string | null>(null)

  useEffect(() => {
    if (warnings[0]?.code !== dismissed) setDismissed(null)
  }, [dismissed, warnings])

  const visibleWarnings = warnings.filter((warning) => warning.code !== dismissed)
  if (visibleWarnings.length === 0) return null

  return (
    <div className="pointer-events-none fixed right-3 top-3 z-40 w-[min(320px,calc(100vw-24px))] space-y-1.5">
      {visibleWarnings.map((warning) => (
        <div
          key={warning.code}
          className={[
            'pointer-events-auto flex items-start gap-2 rounded-2xl border px-3 py-2.5 text-xs shadow-panel animate-slide-in',
            warning.severity === 'urgent'
              ? 'border-danger-400/40 bg-danger-50 text-danger-700'
              : 'border-warn-400/40 bg-warn-50 text-warn-700',
          ].join(' ')}
        >
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/70 text-[10px] font-bold">
            {warning.severity === 'urgent' ? '!' : 'i'}
          </span>
          <span className="flex-1 leading-snug">{warning.message}</span>
          <button
            type="button"
            onClick={() => {
              setDismissed(warning.code)
              onDismiss?.()
            }}
            className="shrink-0 rounded-md px-1 text-current/60 hover:bg-white/60 hover:text-current"
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
