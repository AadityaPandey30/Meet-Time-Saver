import { getSupabase } from './supabaseClient'
import { toMeeting, type MeetingBundle } from './mappers'
import type { ActionItemStatus, Meeting } from '../types/meeting'

export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:3000'

export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** Sends the current Supabase access token; the backend re-verifies it. */
async function authedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await getSupabase().auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new ApiError(401, 'Sign in required')

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  })

  if (!response.ok) {
    let message = response.statusText
    let code: string | undefined
    try {
      const body = (await response.json()) as { error?: string; code?: string }
      message = body.error ?? message
      code = body.code
    } catch {
      // Non-JSON error body; keep the status text.
    }
    throw new ApiError(response.status, message, code)
  }

  return response
}

export async function createMeeting(input: {
  title: string
  plannedDuration: number
  meetUrl?: string | null
  scheduledAt?: string | null
  agenda: { title: string; description?: string | null; allocatedDuration: number }[]
}) {
  const response = await authedFetch('/api/meetings', { method: 'POST', body: JSON.stringify(input) })
  return (await response.json()) as { meeting: MeetingBundle['session']; joinCode: string; joinUrl: string; role: string }
}

export async function joinMeeting(joinCode: string) {
  const response = await authedFetch('/api/meetings/join', { method: 'POST', body: JSON.stringify({ joinCode }) })
  return (await response.json()) as { meeting: MeetingBundle['session']; role: string; userId: string }
}

/** Full rehydrate. Phase 6 calls this after every reconnect. */
export async function fetchMeetingBundle(meetingId: string): Promise<Meeting> {
  const response = await authedFetch(`/api/meetings/${meetingId}`)
  const bundle = (await response.json()) as MeetingBundle & { userId: string }
  return toMeeting(bundle)
}

export async function meetingControl(meetingId: string, action: 'start' | 'pause' | 'resume' | 'end') {
  const response = await authedFetch(`/api/meetings/${meetingId}/controls`, {
    method: 'POST',
    body: JSON.stringify({ action }),
  })
  return response.json()
}

export async function topicAction(
  meetingId: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  const response = await authedFetch(`/api/meetings/${meetingId}/topics`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return response.json()
}

export async function parkItem(meetingId: string, title: string, description?: string) {
  const response = await authedFetch(`/api/meetings/${meetingId}/parking`, {
    method: 'POST',
    body: JSON.stringify({ title, description }),
  })
  return response.json()
}

export async function recordDecision(meetingId: string, title: string, description?: string, agendaItemId?: string) {
  const response = await authedFetch(`/api/meetings/${meetingId}/decisions`, {
    method: 'POST',
    body: JSON.stringify({ title, description, agendaItemId }),
  })
  return response.json()
}

export async function updateDecision(meetingId: string, decisionId: string, title: string, description?: string) {
  const response = await authedFetch(
    `/api/meetings/${meetingId}/decisions?decisionId=${encodeURIComponent(decisionId)}`,
    { method: 'PATCH', body: JSON.stringify({ title, description }) },
  )
  return response.json()
}

export async function deleteDecision(meetingId: string, decisionId: string) {
  const response = await authedFetch(
    `/api/meetings/${meetingId}/decisions?decisionId=${encodeURIComponent(decisionId)}`,
    { method: 'DELETE' },
  )
  return response.json()
}

export async function createActionItem(
  meetingId: string,
  input: {
    title: string
    description?: string
    assigneeName: string
    assigneeUserId?: string | null
    dueDate?: string
  },
) {
  const response = await authedFetch(`/api/meetings/${meetingId}/actions`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.json()
}

export async function updateParkingItem(
  meetingId: string,
  itemId: string,
  input: { status?: string; agendaItemId?: string | null; title?: string; description?: string | null },
) {
  const response = await authedFetch(
    `/api/meetings/${meetingId}/parking?itemId=${encodeURIComponent(itemId)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  )
  return response.json()
}

export async function updateActionItemStatus(meetingId: string, itemId: string, status: ActionItemStatus) {
  const response = await authedFetch(
    `/api/meetings/${meetingId}/actions?itemId=${encodeURIComponent(itemId)}`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
  )
  return response.json()
}

export async function updateActionItem(
  meetingId: string,
  itemId: string,
  input: { title?: string; description?: string; assigneeName?: string; dueDate?: string | null },
) {
  const response = await authedFetch(
    `/api/meetings/${meetingId}/actions?itemId=${encodeURIComponent(itemId)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  )
  return response.json()
}

export async function deleteActionItem(meetingId: string, itemId: string) {
  const response = await authedFetch(
    `/api/meetings/${meetingId}/actions?itemId=${encodeURIComponent(itemId)}`,
    { method: 'DELETE' },
  )
  return response.json()
}

export async function deleteParkingItem(meetingId: string, itemId: string) {
  const response = await authedFetch(
    `/api/meetings/${meetingId}/parking?itemId=${encodeURIComponent(itemId)}`,
    { method: 'DELETE' },
  )
  return response.json()
}

export interface HistoryMeeting {
  id: string
  title: string
  status: 'upcoming' | 'active' | 'paused' | 'completed'
  planned_duration: number
  accumulated_duration: number
  ended_at: string | null
  created_at: string
  created_by: string
  role: 'organizer' | 'participant'
}

export async function fetchHistory(): Promise<{ meetings: HistoryMeeting[] }> {
  const response = await authedFetch('/api/history')
  return response.json() as Promise<{ meetings: HistoryMeeting[] }>
}
