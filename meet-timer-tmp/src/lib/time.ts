import type { AgendaItem, Meeting, MeetingClock, TopicClock } from '../types/meeting'

/**
 * All timer math derives from authoritative timestamps plus accumulated segments.
 * Nothing here ticks; callers pass the current time, so a paused meeting stays
 * paused across tab suspension and re-renders cannot drift the clock.
 */
export function elapsedMs(clock: TopicClock | MeetingClock, now: number): number {
  const running = clock.startedAt ? Math.max(0, now - Date.parse(clock.startedAt)) : 0
  return Math.max(0, clock.accumulatedMs + running)
}

export function isRunning(clock: { status?: string; startedAt: string | null }): boolean {
  return clock.startedAt !== null && clock.status !== 'paused' && clock.status !== 'completed'
}

export function meetingElapsedMs(meeting: Meeting, now: number): number {
  return elapsedMs(meeting.clock, now)
}

export function meetingRemainingMs(meeting: Meeting, now: number): number {
  return meeting.clock.plannedDurationMs - meetingElapsedMs(meeting, now)
}

export function meetingProgress(meeting: Meeting, now: number): number {
  const planned = meeting.clock.plannedDurationMs
  if (planned <= 0) return 0
  return meetingElapsedMs(meeting, now) / planned
}

export function currentTopic(meeting: Meeting): AgendaItem | undefined {
  if (!meeting.currentAgendaItemId) return undefined
  return meeting.agenda.find((item) => item.id === meeting.currentAgendaItemId)
}

export function topicElapsedMs(item: AgendaItem, now: number): number {
  return elapsedMs(item, now)
}

export function topicRemainingMs(item: AgendaItem, now: number): number {
  return item.allocatedMs - topicElapsedMs(item, now)
}

export function topicProgress(item: AgendaItem, now: number): number {
  if (item.allocatedMs <= 0) return 0
  return topicElapsedMs(item, now) / item.allocatedMs
}

export function sortAgenda(items: AgendaItem[]): AgendaItem[] {
  return [...items].sort((a, b) => a.order - b.order)
}

export function formatClock(ms: number): string {
  const safe = Math.max(0, ms)
  const total = Math.floor(safe / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** Signed duration for "over / saved" column, e.g. +2m 10s or -45s. */
export function formatDelta(ms: number): string {
  const sign = ms > 0 ? '+' : ms < 0 ? '-' : ''
  return `${sign}${formatCompactDuration(Math.abs(ms))}`
}

export function formatCompactDuration(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  if (m === 0) return `${s}s`
  if (s === 0) return `${m}m`
  return `${m}m ${s}s`
}

export function formatMinutes(ms: number): string {
  const minutes = Math.round(ms / 60000)
  return `${minutes} min`
}

export function nowIso(): string {
  return new Date().toISOString()
}
