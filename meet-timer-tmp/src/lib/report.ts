import type { Meeting, MeetingReport, TopicReportRow } from '../types/meeting'
import { meetingElapsedMs, nowIso, topicElapsedMs } from './time'

/**
 * Built purely from captured meeting data — no inference, no generated text.
 * The score is a transparent ratio of completed-vs-planned time, shown with its
 * inputs next to it so nobody has to trust a black box.
 */
export function buildReport(meeting: Meeting, now: number): MeetingReport {
  const rows: TopicReportRow[] = meeting.agenda.map((item) => {
    const actual = topicElapsedMs(item, now)
    return {
      id: item.id,
      title: item.title,
      status: item.status,
      plannedMs: item.allocatedMs,
      actualMs: actual,
      deltaMs: actual - item.allocatedMs,
    }
  })

  const completedTopics = rows.filter((row) => row.status === 'completed')
  const skippedTopics = rows.filter((row) => row.status === 'skipped')
  const settled = completedTopics.length + skippedTopics.length
  const agendaCompletionPct = rows.length === 0 ? 0 : Math.round((settled / rows.length) * 100)

  const actualMs = meetingElapsedMs(meeting, now)
  const plannedMs = meeting.clock.plannedDurationMs
  const topicsOverTime = rows.filter((row) => row.actualMs > row.plannedMs + 1000).length
  const pendingActionCount = meeting.actionItems.filter((item) => item.status !== 'completed').length

  // Score: start at 100, subtract documented penalties, floor at 0.
  const disciplineScore = Math.max(
    0,
    Math.round(
      100 -
        (skippedTopics.length / Math.max(1, rows.length)) * 40 -
        Math.min(30, (topicsOverTime / Math.max(1, rows.length)) * 40) -
        (plannedMs > 0 ? Math.min(30, (Math.max(0, actualMs - plannedMs) / plannedMs) * 100) : 0),
    ),
  )

  return {
    meetingId: meeting.id,
    title: meeting.title,
    generatedAt: nowIso(),
    plannedMs,
    actualMs,
    agendaCompletionPct,
    topics: rows,
    completedTopics,
    skippedTopics,
    pendingParking: meeting.parkingLot.filter((item) => item.status === 'pending'),
    decisions: meeting.decisions,
    actionItems: meeting.actionItems,
    metrics: {
      overBudgetMs: actualMs - plannedMs,
      topicsOverTime,
      unplannedTopics: meeting.agenda.filter((item) => item.unplanned).length,
      decisionCount: meeting.decisions.length,
      pendingActionCount,
      disciplineScore,
    },
  }
}

