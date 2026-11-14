import type { ReactNode } from 'react'

type Tone = 'neutral' | 'brand' | 'gentle' | 'urgent' | 'ok'

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-sunken text-ink-muted',
  brand: 'bg-brand-50 text-brand-700',
  gentle: 'bg-warn-50 text-warn-700',
  urgent: 'bg-danger-50 text-danger-700',
  ok: 'bg-ok-50 text-ok-700',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  )
}
