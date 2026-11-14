import type {
  ActionItem,
  AgendaItem,
  Decision,
  Meeting,
  Participant,
  ParkingItem,
} from '../types/meeting'
import type {
  ActionItemRow,
  AgendaItemRow,
  MeetingRecordRow,
  MeetingSessionRow,
  ParticipantRow,
  ParkingItemRow,
} from './types/rows'

/**
 * The wire format is snake_case seconds; the UI works in camelCase ms.
 * Conversion happens exactly once, here, so no component ever reasons about
 * units — the single most likely source of timer bugs.
 */

const sec = (value: number | null | undefined): number => Math.max(0, (value ?? 0) * 1000)

export function toAgendaItem(row: AgendaItemRow): AgendaItem {
  return {
    id: row.id,
    title: row.title,
    allocatedMs: sec(row.allocated_duration),
    status: row.status,
    order: row.position,
    unplanned: row.is_unplanned,
    startedAt: row.started_at,
    accumulatedMs: sec(row.actual_duration),
    completedAt: row.completed_at,
  }
}

export function toParkingItem(row: ParkingItemRow): ParkingItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    status: row.status,
    createdAt: row.created_at,
    agendaItemId: row.agenda_item_id,
  }
}

export function toDecision(row: MeetingRecordRow): Decision {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    agendaItemId: row.agenda_item_id,
    createdAt: row.created_at,
  }
}

export function toActionItem(row: ActionItemRow): ActionItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    assignee: row.assignee_name,
    dueDate: row.due_date ?? '',
    status: row.status,
    createdAt: row.created_at,
  }
}

export function toParticipant(row: ParticipantRow, displayName: string, online: boolean): Participant {
  return { id: row.user_id, name: displayName, role: row.role, online }
}

export interface MeetingBundle {
  session: MeetingSessionRow
  agenda: AgendaItemRow[]
  parking: ParkingItemRow[]
  decisions: MeetingRecordRow[]
  actions: ActionItemRow[]
  participants: ParticipantRow[]
  displayNames: Record<string, string>
  onlineUserIds?: string[]
}

/** Assembles the single Meeting object both surfaces render. */
export function toMeeting(bundle: MeetingBundle): Meeting {
  const { session } = bundle
  const online = new Set(bundle.onlineUserIds ?? [])

  return {
    id: session.id,
    joinCode: session.join_code,
    title: session.title,
    scheduledAt: session.scheduled_at,
    meetUrl: session.meet_url,
    clock: {
      status: session.status,
      // startedAt is only meaningful while running; paused/completed bank time
      // into accumulated_duration instead.
      startedAt: session.status === 'active' ? session.started_at : null,
      accumulatedMs: sec(session.accumulated_duration),
      plannedDurationMs: sec(session.planned_duration),
    },
    currentAgendaItemId: session.current_agenda_item_id,
    stateVersion: Number(session.state_version),
    agenda: bundle.agenda.map(toAgendaItem),
    parkingLot: bundle.parking.map(toParkingItem),
    decisions: bundle.decisions.map(toDecision),
    actionItems: bundle.actions.map(toActionItem),
    participants: bundle.participants.map((row) =>
      toParticipant(row, bundle.displayNames[row.user_id] ?? 'Member', online.has(row.user_id)),
    ),
  }
}
