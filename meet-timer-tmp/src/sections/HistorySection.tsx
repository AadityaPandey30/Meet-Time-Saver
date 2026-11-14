import { useEffect, useState } from 'react'
import { fetchHistory } from '../backend/api'
import { formatCompactDuration } from '../lib/time'
import { Badge } from '../ui/Badge'
import { Card, EmptyState } from '../ui/Card'

interface HistoryMeeting {
  id: string
  title: string
  status: string
  planned_duration: number
  accumulated_duration: number
  ended_at: string | null
  created_at: string
  role: string
}

export function HistorySection() {
  const [meetings, setMeetings] = useState<HistoryMeeting[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let active = true
    void fetchHistory()
      .then((result) => {
        if (active) {
          setMeetings(result.meetings as HistoryMeeting[])
          setStatus('ready')
        }
      })
      .catch(() => {
        if (active) setStatus('error')
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <Card title="Meeting history" subtitle="Your recent sessions">
      {status === 'loading' && <p className="text-xs text-ink-muted">Loading history…</p>}
      {status === 'error' && <p className="text-xs text-danger-700">Could not load meeting history.</p>}
      {status === 'ready' && meetings.length === 0 && <EmptyState>No meetings yet.</EmptyState>}
      {status === 'ready' && meetings.length > 0 && (
        <ul className="space-y-1.5">
          {meetings.map((meeting) => (
            <li key={meeting.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-ink">{meeting.title}</p>
                <p className="text-[11px] text-ink-faint">
                  {new Date(meeting.created_at).toLocaleDateString()} · {formatCompactDuration(meeting.accumulated_duration * 1000)} used
                </p>
              </div>
              <Badge tone={meeting.status === 'completed' ? 'ok' : 'neutral'}>{meeting.status}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
