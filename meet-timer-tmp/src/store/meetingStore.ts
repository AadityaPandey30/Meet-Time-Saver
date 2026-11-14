import { useSyncExternalStore } from 'react'
import type { ActionItemStatus, Meeting, UserRole } from '../types/meeting'
import { createMockMeeting } from '../lib/mockData'
import { nowIso } from '../lib/time'

/**
 * A single meeting store is shared by the floating overlay and the side panel.
 * Phase 2 swaps `source` for Supabase hydration and Phase 6 adds an optimistic
 * mutation queue; components only ever see `useMeeting()`, so neither change
 * touches the UI.
 */

export interface MeetingState {
  meeting: Meeting | null
  role: UserRole
  /** Wall-clock ms, advanced by the tick hook below. Never sent to a server. */
  now: number
}

let state: MeetingState = {
  meeting: createMockMeeting(),
  role: 'organizer',
  now: Date.now(),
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
  updateMeeting(updater: (meeting: Meeting) => Meeting) {
    mutateMeeting(updater)
  },
  setActionItemStatus(id: string, status: ActionItemStatus) {
    mutateMeeting((meeting) => ({
      ...meeting,
      actionItems: meeting.actionItems.map((item) => (item.id === id ? { ...item, status } : item)),
    }))
  },
  reset() {
    setState({ meeting: createMockMeeting(), now: Date.now() })
  },
  clear() {
    setState({ meeting: null })
  },
  nowIso,
}

export function useMeetingState(): MeetingState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function useMeeting(): Meeting | null {
  return useMeetingState().meeting
}
