import {
  meetingControl,
  topicAction,
  parkItem,
  recordDecision,
  createActionItem,
  fetchMeetingBundle,
  updateParkingItem,
  updateActionItemStatus,
  updateDecision,
  deleteDecision,
  updateActionItem,
  deleteActionItem,
  deleteParkingItem,
} from '../backend/api'
import type { ActionItemStatus, ParkingItemStatus } from '../types/meeting'
import { meetingStore } from '../store/meetingStore'

/**
 * Organizer commands for Phase 3.
 *
 * Every mutation is a server round-trip: the database functions own the
 * authoritative timestamps, so we never compute a new clock locally and push it.
 * After the RPC lands we refetch the bundle — small payloads and no risk of the
 * client's guess drifting from the server's answer. Phase 6 replaces the refetch
 * with realtime deltas.
 */

let inFlight: Promise<void> | null = null

async function refresh(meetingId: string): Promise<void> {
  const meeting = await fetchMeetingBundle(meetingId)
  meetingStore.hydrate(meeting, meetingStore.getSnapshot().role, meeting.stateVersion)
}

async function run(meetingId: string, task: () => Promise<unknown>): Promise<void> {
  try {
    await task()
    await refresh(meetingId)
  } catch (error) {
    meetingStore.setError(error instanceof Error ? error.message : 'Command failed')
  }
}

/** Serialises commands so two quick clicks cannot interleave their refetches. */
function enqueue(task: () => Promise<void>): Promise<void> {
  const next = (inFlight ?? Promise.resolve()).then(task, task)
  inFlight = next
  return next
}

export function controlMeeting(meetingId: string, action: 'start' | 'pause' | 'resume' | 'end') {
  return enqueue(() => run(meetingId, () => meetingControl(meetingId, action)))
}

export function startTopic(meetingId: string, agendaItemId: string) {
  return enqueue(() => run(meetingId, () => topicAction(meetingId, { action: 'start', agendaItemId })))
}

export function completeTopic(meetingId: string, agendaItemId: string) {
  return enqueue(() => run(meetingId, () => topicAction(meetingId, { action: 'complete', agendaItemId })))
}

export function skipTopic(meetingId: string, agendaItemId: string) {
  return enqueue(() => run(meetingId, () => topicAction(meetingId, { action: 'skip', agendaItemId })))
}

export function addTopic(
  meetingId: string,
  input: { title: string; allocatedDuration: number; isUnplanned?: boolean },
) {
  return enqueue(() => run(meetingId, () => topicAction(meetingId, { action: 'add', ...input })))
}

export function reorderTopics(meetingId: string, orderedIds: string[]) {
  return enqueue(() => run(meetingId, () => topicAction(meetingId, { action: 'reorder', orderedIds })))
}

export function updateTopic(
  meetingId: string,
  agendaItemId: string,
  input: { title: string; allocatedDuration: number; description?: string },
) {
  return enqueue(() =>
    run(meetingId, () => topicAction(meetingId, { action: 'update', agendaItemId, ...input })),
  )
}

export function deleteTopic(meetingId: string, agendaItemId: string) {
  return enqueue(() => run(meetingId, () => topicAction(meetingId, { action: 'delete', agendaItemId })))
}

export function addParkingItem(meetingId: string, title: string, description?: string) {
  return enqueue(() => run(meetingId, () => parkItem(meetingId, title, description)))
}

export function updateParking(
  meetingId: string,
  itemId: string,
  status: ParkingItemStatus,
  agendaItemId?: string | null,
) {
  return enqueue(() => run(meetingId, () => updateParkingItem(meetingId, itemId, { status, agendaItemId })))
}

export function addDecision(meetingId: string, title: string, description?: string, agendaItemId?: string) {
  return enqueue(() => run(meetingId, () => recordDecision(meetingId, title, description, agendaItemId)))
}

export function editDecision(meetingId: string, decisionId: string, title: string, description?: string) {
  return enqueue(() => run(meetingId, () => updateDecision(meetingId, decisionId, title, description)))
}

export function removeDecision(meetingId: string, decisionId: string) {
  return enqueue(() => run(meetingId, () => deleteDecision(meetingId, decisionId)))
}

export function addActionItem(
  meetingId: string,
  input: {
    title: string
    description?: string
    assigneeName: string
    assigneeUserId?: string | null
    dueDate?: string
  },
) {
  return enqueue(() => run(meetingId, () => createActionItem(meetingId, input)))
}

export function updateActionStatus(meetingId: string, itemId: string, status: ActionItemStatus) {
  return enqueue(() => run(meetingId, () => updateActionItemStatus(meetingId, itemId, status)))
}

export function editActionItem(
  meetingId: string,
  itemId: string,
  input: { title?: string; description?: string; assigneeName?: string; dueDate?: string | null },
) {
  return enqueue(() => run(meetingId, () => updateActionItem(meetingId, itemId, input)))
}

export function removeActionItem(meetingId: string, itemId: string) {
  return enqueue(() => run(meetingId, () => deleteActionItem(meetingId, itemId)))
}

export function removeParkingItem(meetingId: string, itemId: string) {
  return enqueue(() => run(meetingId, () => deleteParkingItem(meetingId, itemId)))
}
