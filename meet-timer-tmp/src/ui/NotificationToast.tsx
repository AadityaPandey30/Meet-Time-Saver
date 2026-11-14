import type { Warning } from '../types/meeting'

/**
 * In-UI notification stack. Phase 6 mirrors these into chrome.notifications;
 * keeping the presentation here means one source of truth for copy.
 */
export function NotificationToast({ warnings, onDismiss }: { warnings: Warning[]; onDismiss?: () => void }) {
  if (warnings.length === 0) return null

  return (
    <div className="space-y-1.5">
      {warnings.map((warning) => (
        <div
          key={warning.code}
          className={[
            'flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-xs shadow-sm animate-slide-in',
            warning.severity === 'urgent'
              ? 'bg-danger-500 text-white'
              : 'bg-ink text-white/95',
          ].join(' ')}
        >
          <span>{warning.message}</span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="shrink-0 text-current/70 hover:text-current"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
