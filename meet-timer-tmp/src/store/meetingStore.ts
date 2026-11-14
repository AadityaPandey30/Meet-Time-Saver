import { useSyncExternalStore } from 'react'
import type { ActionItemStatus, Meeting, UserRole } from '../types/meeting'
import { nowIso } from '../lib/time'

/**
 * One store, two surfaces. During Phase 1 it was seeded with mock data; from
 * Phase 2 it starts empty and is hydrated from the backend. The component API
 * (`useMeetingState`) is unchanged, so no UI file had to move.
 *
 * Phase 6 adds an optimistic mutation queue and realtime reconciliation here.
 */

export interface MeetingState {
  meeting: Meeting | null
  role: UserRole
  /** Wall-clock ms, advanced by the tick hook. Never sent to a server. */
  now: number
  status: 'idle' | 'loading' | 'ready' | 'error'
  error: string | null
  /** Server sequence of the newest applied event; guards against stale updates. */
  lastSeq: number
}

let state: MeetingState = {
  meeting: null,
  role: 'organizer',
  now: Date.now(),
  status: 'idle',
  error: null,
  lastSeq: 0,
}

const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function setState(patch: Partial<MeetingState>) {
  state = { ...state, ...patch }
  emit()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): MeetingState {
  return state
}

function mutateMeeting(updater: (meeting: Meeting) => Meeting) {
  if (!state.meeting) return
  const next = updater(state.meeting)
  setState({ meeting: { ...next, stateVersion: next.stateVersion + 1 } })
}

export const meetingStore = {
  subscribe,
  getSnapshot,

  tick(now = Date.now()) {
    if (now === state.now) return
    state = { ...state, now }
    emit()
  },

  setRole(role: UserRole) {
    setState({ role })
  },

  setLoading() {
    setState({ status: 'loading', error: null })
  },

  setError(error: string) {
    setState({ status: 'error', error })
  },

  /**
   * Applies a server-authored meeting snapshot. `seq` comes from meeting_events;
   * anything not newer than what we already applied is dropped, which is what
   * prevents a reconnecting participant from flashing an older agenda.
   */
  hydrate(meeting: Meeting, role: UserRole, seq = 0) {
    if (seq > 0 && seq < state.lastSeq) return
    setState({ meeting, role, status: 'ready', error: null, lastSeq: Math.max(seq, state.lastSeq) })
  },

  /** Local-only edit, replaced by a server round-trip in Phase 3. */
  updateMeeting(updater: (meeting: Meeting) => Meeting) {
    mutateMeeting(updater)
  },

  setActionItemStatus(id: string, status: ActionItemStatus) {
    mutateMeeting((meeting) => ({
      ...meeting,
      actionItems: meeting.actionItems.map((item) => (item.id === id ? { ...item, status } : item)),
    }))
  },

  clear() {
    setState({ meeting: null, status: 'idle', error: null, lastSeq: 0 })
  },

  nowIso,
}

export function useMeetingState(): MeetingState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function useMeeting(): Meeting | null {
  return useMeetingState().meeting
}
