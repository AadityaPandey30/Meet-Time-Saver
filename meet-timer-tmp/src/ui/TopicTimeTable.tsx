import type { TopicReportRow } from '../types/meeting'
import { formatClock, formatDelta } from '../lib/time'

export function TopicTimeTable({ rows }: { rows: TopicReportRow[] }) {
  return (
    <div className="overflow-x-auto no-scrollbar">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wide text-ink-faint">
            <th className="py-1 pr-2 font-medium">Topic</th>
            <th className="py-1 pr-2 text-right font-medium">Planned</th>
            <th className="py-1 pr-2 text-right font-medium">Actual</th>
            <th className="py-1 text-right font-medium">Δ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-line/70">
              <td className="max-w-[9rem] truncate py-1.5 pr-2 text-ink">{row.title}</td>
              <td className="py-1.5 pr-2 text-right font-mono tabular-nums text-ink-muted">
                {formatClock(row.plannedMs)}
              </td>
              <td className="py-1.5 pr-2 text-right font-mono tabular-nums text-ink">
                {formatClock(row.actualMs)}
              </td>
              <td
                className={`py-1.5 text-right font-mono tabular-nums ${
                  row.deltaMs > 0 ? 'text-warn-700' : 'text-ok-700'
                }`}
              >
                {formatDelta(row.deltaMs)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-sunken px-2.5 py-2">
      <p className="font-mono text-sm font-semibold tabular-nums text-ink">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-ink-faint">{label}</p>
    </div>
  )
}
