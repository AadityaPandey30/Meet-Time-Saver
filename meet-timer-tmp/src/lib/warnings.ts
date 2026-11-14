import type { AgendaItem, Meeting, Warning, WarningThresholds } from '../types/meeting'
import { DEFAULT_THRESHOLDS } from '../types/meeting'
import { currentTopic, formatCompactDuration, meetingProgress, meetingRemainingMs, topicElapsedMs, topicProgress } from './time'

const MINUTE = 60_000

/**
 * Warnings are derived, never persisted: the same inputs always produce the same
 * list, so reconnecting clients cannot show a stale "time is up" banner.
 * Order: most urgent first, and the caller shows only the head of the list.
 */
export function computeWarnings(
  meeting: Meeting,
  now: number,
  thresholds: WarningThresholds = DEFAULT_THRESHOLDS,
): Warning[] {
  if (meeting.clock.status === 'upcoming' || meeting.clock.status === 'completed') return []

  const warnings: Warning[] = []
  const topic = currentTopic(meeting)

  if (topic && topic.allocatedMs > 0) {
    const ratio = topicProgress(topic, now)
    const over = topicElapsedMs(topic, now) - topic.allocatedMs

    if (ratio >= thresholds.topicUrgent) {
      warnings.push({
        code: 'topic-way-over',
        severity: 'urgent',
        scope: 'topic',
        message: `“${topic.title}” is ${formatCompactDuration(over)} past its limit — wrap up or skip.`,
      })
    } else if (over >= 0) {
      warnings.push({
        code: 'topic-over-time',
        severity: 'urgent',
        scope: 'topic',
        message: `“${topic.title}” has used its ${formatCompactDuration(topic.allocatedMs)} allocation.`,
      })
    } else if (ratio >= thresholds.topicGentle) {
      warnings.push({
        code: 'topic-near-limit',
        severity: 'gentle',
        scope: 'topic',
        message: `“${topic.title}” has ${formatCompactDuration(-over)} left.`,
      })
    }
  }

  const meetingRatio = meetingProgress(meeting, now)
  const remaining = meetingRemainingMs(meeting, now)

  if (meetingRatio >= thresholds.meetingUrgent) {
    warnings.push({
      code: 'meeting-over-time',
      severity: 'urgent',
      scope: 'meeting',
      message: `Meeting is ${formatCompactDuration(-remaining)} over its planned duration.`,
    })
  } else if (meetingRatio >= thresholds.meetingGentle) {
    warnings.push({
      code: 'meeting-near-end',
      severity: 'gentle',
      scope: 'meeting',
      message: `${formatCompactDuration(remaining)} of meeting time left.`,
    })
  }

  const pending = pendingTopics(meeting)
  if (pending.length > 0 && remaining < pending.length * 5 * MINUTE) {
    warnings.push({
      code: 'pending-topics',
      severity: remaining < 0 ? 'urgent' : 'gentle',
      scope: 'meeting',
      message: `${pending.length} topic${pending.length === 1 ? '' : 's'} still pending — not enough time left for all.`,
    })
  }

  const rank = (warning: Warning) => (warning.severity === 'urgent' ? 0 : 1)
  return warnings.sort((a, b) => rank(a) - rank(b))
}

export function pendingTopics(meeting: Meeting): AgendaItem[] {
  return meeting.agenda.filter((item) => item.status === 'pending')
}

export type TimerTone = 'neutral' | 'gentle' | 'urgent'

export function toneForRatio(ratio: number, thresholds: WarningThresholds = DEFAULT_THRESHOLDS): TimerTone {
  if (ratio >= 1) return 'urgent'
  if (ratio >= thresholds.topicGentle) return 'gentle'
  return 'neutral'
}
