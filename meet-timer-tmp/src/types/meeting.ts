export type MeetingStatus = 'upcoming' | 'active' | 'paused' | 'completed'

export type AgendaItemStatus = 'pending' | 'active' | 'completed' | 'skipped' | 'paused'

export type ParkingItemStatus = 'pending' | 'added_to_agenda' | 'deferred' | 'resolved' | 'discarded'

export type ActionItemStatus = 'pending' | 'in_progress' | 'completed'

export type UserRole = 'organizer' | 'participant'

/** Timer source of truth. Mirrors meeting_sessions in Phase 2+. */
export interface MeetingClock {
  status: MeetingStatus
  /** ISO timestamp of the last start/resume, null while not running. */
  startedAt: string | null
  /** Total ms accumulated across all previous run segments. */
  accumulatedMs: number
  plannedDurationMs: number
}

export interface TopicClock {
  startedAt: string | null
  accumulatedMs: number
}

export interface AgendaItem extends TopicClock {
  id: string
  title: string
  allocatedMs: number
  status: AgendaItemStatus
  order: number
  unplanned: boolean
  completedAt?: string | null
}

export interface ParkingItem {
  id: string
  title: string
  description?: string
  status: ParkingItemStatus
  createdAt: string
  /** Set when the item is promoted into the agenda. */
  agendaItemId?: string | null
}

export interface Decision {
  id: string
  title: string
  description?: string
  agendaItemId?: string | null
  createdAt: string
}

export interface ActionItem {
  id: string
  title: string
  description?: string
  assignee: string
  dueDate: string
  status: ActionItemStatus
  createdAt: string
}

export interface Participant {
  id: string
  name: string
  role: UserRole
  online: boolean
}

export interface Meeting {
  id: string
  joinCode: string
  title: string
  /** ISO timestamp the meeting is scheduled to start, optional in the MVP. */
  scheduledAt?: string | null
  meetUrl?: string | null
  clock: MeetingClock
  currentAgendaItemId: string | null
  stateVersion: number
  agenda: AgendaItem[]
  parkingLot: ParkingItem[]
  decisions: Decision[]
  actionItems: ActionItem[]
  participants: Participant[]
}

export interface WarningThresholds {
  /** Fraction of a topic's allocation that triggers a gentle warning. */
  topicGentle: number
  /** Fraction of a topic's allocation that triggers an urgent warning. */
  topicUrgent: number
  /** Fraction of the meeting's planned duration that triggers a gentle warning. */
  meetingGentle: number
  /** Fraction of the meeting's planned duration that triggers an urgent warning. */
  meetingUrgent: number
}

export const DEFAULT_THRESHOLDS: WarningThresholds = {
  topicGentle: 0.8,
  topicUrgent: 2,
  meetingGentle: 0.8,
  meetingUrgent: 1,
}

export type WarningSeverity = 'gentle' | 'urgent'

export interface Warning {
  code:
    | 'topic-near-limit'
    | 'topic-over-time'
    | 'topic-way-over'
    | 'meeting-near-end'
    | 'meeting-over-time'
    | 'pending-topics'
  severity: WarningSeverity
  scope: 'topic' | 'meeting'
  message: string
}

export interface TopicReportRow {
  id: string
  title: string
  status: AgendaItemStatus
  plannedMs: number
  actualMs: number
  deltaMs: number
}

export interface MeetingReport {
  meetingId: string
  title: string
  generatedAt: string
  plannedMs: number
  actualMs: number
  agendaCompletionPct: number
  topics: TopicReportRow[]
  completedTopics: TopicReportRow[]
  skippedTopics: TopicReportRow[]
  pendingParking: ParkingItem[]
  decisions: Decision[]
  actionItems: ActionItem[]
  metrics: {
    overBudgetMs: number
    topicsOverTime: number
    unplannedTopics: number
    decisionCount: number
    pendingActionCount: number
    disciplineScore: number
  }
}

export interface WarningSettings {
  enabled: boolean
  thresholds: WarningThresholds
}
