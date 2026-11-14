import { createMeeting, fetchMeetingBundle, joinMeeting } from '../backend/api'
import { currentUser } from '../backend/auth'
import { meetingStore } from '../store/meetingStore'

/**
 * Rehydrates the shared store after login, extension restart, reconnect or
 * browser suspension. Phase 6 calls this on every realtime reconnect; it is
 * deliberately idempotent so calling it twice is harmless.
 */

const ACTIVE_MEETING_KEY = 'meettime.activeMeetingId'

export async function loadActiveMeeting(meetingId: string): Promise<void> {
  meetingStore.setLoading()
  try {
    const user = await currentUser()
    if (!user) {
      meetingStore.setError('Sign in required')
      return
    }
    const meeting = await fetchMeetingBundle(meetingId)
    const role = meeting.participants.find((p) => p.id === user.userId)?.role ?? 'participant'
    if (meeting.clock.status === 'completed') {
      await chrome.storage.local.remove(ACTIVE_MEETING_KEY)
    } else {
      await chrome.storage.local.set({ [ACTIVE_MEETING_KEY]: meetingId })
    }
    meetingStore.hydrate(meeting, role, meeting.stateVersion)
  } catch (error) {
    meetingStore.setError(error instanceof Error ? error.message : 'Could not load the meeting')
    throw error
  }
}

export async function restoreSession(): Promise<string | null> {
  const stored = await chrome.storage.local.get(ACTIVE_MEETING_KEY)
  const meetingId = stored[ACTIVE_MEETING_KEY] as string | undefined
  if (!meetingId) return null
  try {
    await loadActiveMeeting(meetingId)
  } catch {
    return null
  }
  const restored = meetingStore.getSnapshot().meeting
  if (restored?.id !== meetingId || restored.clock.status === 'completed') {
    meetingStore.clear()
    return null
  }
  return meetingId
}

export async function leaveMeeting(): Promise<void> {
  await chrome.storage.local.remove(ACTIVE_MEETING_KEY)
  meetingStore.clear()
}

/** Bound to the panel's Retry button when hydration fails. */
export async function retry(): Promise<void> {
  const stored = await chrome.storage.local.get(ACTIVE_MEETING_KEY)
  const meetingId = stored[ACTIVE_MEETING_KEY] as string | undefined
  if (meetingId) {
    try {
      await loadActiveMeeting(meetingId)
    } catch {
      // The store already contains the actionable error for the Retry banner.
    }
  }
}

/** Creates a meeting, then hydrates straight into it. */
export async function startMeeting(input: {
  title: string
  plannedDuration: number
  agenda: { title: string; allocatedDuration: number }[]
}): Promise<void> {
  meetingStore.setLoading()
  try {
    const created = await createMeeting(input)
    await loadActiveMeeting(created.meeting.id)
  } catch (error) {
    meetingStore.setError(error instanceof Error ? error.message : 'Could not create the meeting')
    throw error
  }
}

/** Joins by join code, then hydrates into the existing meeting. */
export async function joinByCode(joinCode: string): Promise<void> {
  meetingStore.setLoading()
  try {
    const joined = await joinMeeting(joinCode.trim().toUpperCase())
    await loadActiveMeeting(joined.meeting.id)
  } catch (error) {
    meetingStore.setError(error instanceof Error ? error.message : 'Could not join the meeting')
    throw error
  }
}
