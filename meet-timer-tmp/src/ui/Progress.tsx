import type { TimerTone } from '../lib/warnings'

const tones: Record<TimerTone, { text: string; track: string; bar: string }> = {
  neutral: { text: 'text-ink', track: 'bg-surface-sunken', bar: 'bg-brand-500' },
  gentle: { text: 'text-warn-700', track: 'bg-warn-50', bar: 'bg-warn-400' },
  urgent: { text: 'text-danger-700', track: 'bg-danger-50', bar: 'bg-danger-500' },
}

interface ProgressBarProps {
  /** 0..1+, values above 1 are clamped for display but keep the urgent tone. */
  value: number
  tone?: TimerTone
  label?: string
  className?: string
}

export function ProgressBar({ value, tone = 'neutral', label, className = '' }: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, value * 100))
  return (
    <div
      className={`h-1.5 w-full overflow-hidden rounded-full ${tones[tone].track} ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ease-linear ${tones[tone].bar}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

export function ProgressRing({
  value,
  tone = 'neutral',
  size = 44,
  stroke = 4,
  children,
}: {
  value: number
  tone?: TimerTone
  size?: number
  stroke?: number
  children?: React.ReactNode
}) {
  const clamped = Math.min(1, Math.max(0, value))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const colors: Record<TimerTone, string> = {
    neutral: 'stroke-brand-500',
    gentle: 'stroke-warn-400',
    urgent: 'stroke-danger-500',
  }

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-line"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          className={`${colors[tone]} transition-[stroke-dashoffset] duration-500 ease-linear`}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}
