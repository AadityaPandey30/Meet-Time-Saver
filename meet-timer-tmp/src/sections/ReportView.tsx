import type { MeetingReport } from '../types/meeting'
import { formatClock, formatCompactDuration, formatDelta } from '../lib/time'
import { Card, EmptyState } from '../ui/Card'
import { Metric, TopicTimeTable } from '../ui/TopicTimeTable'

export function ReportView({ report }: { report: MeetingReport }) {
  const { metrics } = report
  return (
    <div className="space-y-3">
      <Card title={report.title} subtitle="Meeting report">
        <div className="grid grid-cols-2 gap-1.5">
          <Metric label="Actual" value={formatClock(report.actualMs)} />
          <Metric label="Planned" value={formatClock(report.plannedMs)} />
          <Metric label="Agenda done" value={`${report.agendaCompletionPct}%`} />
          <Metric
            label={metrics.overBudgetMs > 0 ? 'Over budget' : 'Under budget'}
            value={formatCompactDuration(Math.abs(metrics.overBudgetMs))}
          />
        </div>
      </Card>

      <Card title="Planned vs actual">
        {report.topics.length === 0 ? (
          <EmptyState>No topics were captured.</EmptyState>
        ) : (
          <TopicTimeTable rows={report.topics} />
        )}
      </Card>

      <Card title="Discipline metrics" subtitle="Measured from captured data only">
        <div className="grid grid-cols-2 gap-1.5">
          <Metric label="Topics over time" value={String(metrics.topicsOverTime)} />
          <Metric label="Unplanned topics" value={String(metrics.unplannedTopics)} />
          <Metric label="Decisions" value={String(metrics.decisionCount)} />
          <Metric label="Open actions" value={String(metrics.pendingActionCount)} />
        </div>
        <div className="mt-2 flex items-center justify-between rounded-xl bg-brand-50 px-3 py-2">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-brand-700">Discipline score</p>
            <p className="text-[10px] text-ink-faint">100 − skipped topics − overruns − time over budget</p>
          </div>
          <p className="font-mono text-xl font-semibold tabular-nums text-brand-700">
            {metrics.disciplineScore}
          </p>
        </div>
      </Card>

      <Card title="Topics" action={<span className="text-[11px] text-ink-faint">{report.completedTopics.length} completed</span>}>
        {report.completedTopics.length === 0 && report.skippedTopics.length === 0 ? (
          <EmptyState>No topics were settled.</EmptyState>
        ) : (
          <ul className="space-y-1 text-xs">
            {report.completedTopics.map((row) => (
              <li key={row.id} className="flex justify-between gap-2">
                <span className="truncate text-ink">{row.title}</span>
                <span className="shrink-0 font-mono tabular-nums text-ink-muted">{formatDelta(row.deltaMs)}</span>
              </li>
            ))}
            {report.skippedTopics.map((row) => (
              <li key={row.id} className="flex justify-between gap-2 text-ink-faint">
                <span className="truncate line-through">{row.title}</span>
                <span className="shrink-0">skipped</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Open outcomes">
        <ul className="space-y-1 text-xs">
          <li className="flex justify-between gap-2">
            <span className="text-ink-muted">Pending parking-lot items</span>
            <span className="font-mono tabular-nums">{report.pendingParking.length}</span>
          </li>
          <li className="flex justify-between gap-2">
            <span className="text-ink-muted">Decisions recorded</span>
            <span className="font-mono tabular-nums">{report.decisions.length}</span>
          </li>
          <li className="flex justify-between gap-2">
            <span className="text-ink-muted">Action items</span>
            <span className="font-mono tabular-nums">{report.actionItems.length}</span>
          </li>
        </ul>
      </Card>
    </div>
  )
}
