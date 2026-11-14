import type { Warning } from '../types/meeting'

export function WarningBanner({ warnings }: { warnings: Warning[] }) {
  if (warnings.length === 0) return null
  const head = warnings[0]
  const urgent = head.severity === 'urgent'

  return (
    <div
      role="status"
      className={[
        'flex items-start gap-2 rounded-xl border px-3 py-2 text-xs animate-slide-in',
        urgent ? 'border-danger-400/50 bg-danger-50 text-danger-700' : 'border-warn-400/50 bg-warn-50 text-warn-700',
      ].join(' ')}
    >
      <span aria-hidden className="mt-px text-sm leading-none">
        {urgent ? '!' : 'i'}
      </span>
      <div className="min-w-0">
        <p className="font-medium">{head.message}</p>
        {warnings.length > 1 && (
          <p className="mt-0.5 opacity-80">{warnings.length - 1} more warning(s)</p>
        )}
      </div>
    </div>
  )
}
