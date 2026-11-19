import { useEffect, useState } from 'react'
import { joinByCode, loadActiveMeeting, startMeeting } from '../app/session'
import { fetchHistory, type HistoryMeeting } from '../backend/api'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'

interface StartPanelProps {
  email: string
  notice?: string | null
  onSignOut: () => void
}

type Mode = 'create' | 'join'

/** Shown when signed in but not yet in a meeting: the only two ways in. */
export function StartPanel({ email, notice, onSignOut }: StartPanelProps) {
  const [mode, setMode] = useState<Mode>('create')
  const [title, setTitle] = useState('')
  const [minutes, setMinutes] = useState('30')
  const [agenda, setAgenda] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recentMeetings, setRecentMeetings] = useState<HistoryMeeting[]>([])
  const [historyBusy, setHistoryBusy] = useState(true)

  useEffect(() => {
    let active = true
    void fetchHistory()
      .then(({ meetings }) => {
        if (active) setRecentMeetings(meetings)
      })
      .catch(() => {
        if (active) setRecentMeetings([])
      })
      .finally(() => {
        if (active) setHistoryBusy(false)
      })
    return () => {
      active = false
    }
  }, [])

  const plannedSeconds = Math.round(Number(minutes) * 60)
  const durationValid = Number.isFinite(plannedSeconds) && plannedSeconds >= 60

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      if (mode === 'create') {
        const topics = agenda
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
        const allocated = topics.length > 0 ? Math.floor(plannedSeconds / topics.length) : 0
        await startMeeting({
          title: title.trim(),
          plannedDuration: plannedSeconds,
          agenda: topics.map((topic) => ({ title: topic, allocatedDuration: allocated })),
        })
      } else {
        await joinByCode(joinCode)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const canSubmit =
    !busy && (mode === 'create' ? title.trim().length > 0 && durationValid : joinCode.trim().length > 0)

  return (
    <div className="mt-root flex min-h-screen items-center justify-center bg-surface-sunken p-6">
      <div className="w-full max-w-sm">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="truncate text-[11px] text-ink-faint">{email}</p>
          <Button size="sm" variant="ghost" onClick={onSignOut}>
            Sign out
          </Button>
        </div>

        <div className="mb-3">
          <p className="text-sm font-semibold text-ink">What would you like to do?</p>
          <p className="mt-0.5 text-xs text-ink-muted">Start a fresh timer or reopen a previous meeting.</p>
        </div>

        <nav className="mb-2 flex gap-1" aria-label="Start mode">
          {(['create', 'join'] as Mode[]).map((entry) => (
            <button
              key={entry}
              type="button"
              onClick={() => {
                setMode(entry)
                setError(null)
              }}
              aria-current={mode === entry}
              className={[
                'flex-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors',
                mode === entry ? 'bg-brand-500 text-white' : 'bg-surface text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              {entry === 'create' ? 'New meeting' : 'Join with code'}
            </button>
          ))}
        </nav>

        <Card title={mode === 'create' ? 'Start a new meeting' : 'Join a meeting'} subtitle={mode === 'create' ? 'Set the plan first. Start the timer when the discussion begins.' : 'Enter the organizer-provided code.'}>
          {notice && (
            <p className="mb-3 rounded-xl border border-ok-400/40 bg-ok-50 px-2.5 py-2 text-xs text-ok-700">
              {notice}
            </p>
          )}
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault()
              void submit()
            }}
          >
            {mode === 'create' ? (
              <>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-ink-faint">Title</span>
                  <input
                    required
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Weekly sync"
                    className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-ink-faint">Planned duration (minutes)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={minutes}
                    onChange={(event) => setMinutes(event.target.value)}
                    className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-ink-faint">Agenda topics <span className="text-ink-faint">(optional, one per line)</span></span>
                  <textarea
                    rows={4}
                    value={agenda}
                    onChange={(event) => setAgenda(event.target.value)}
                    placeholder={'Introductions\nStatus round\nDecisions'}
                    className="w-full resize-y rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500"
                  />
                </label>
                {!durationValid && (
                  <p className="text-[11px] text-urgent-700">Duration must be at least 1 minute.</p>
                )}
              </>
            ) : (
              <label className="block">
                <span className="mb-0.5 block text-[11px] text-ink-faint">Join code</span>
                <input
                  required
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value)}
                  placeholder="ABCD-2345"
                  className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-center font-mono text-sm uppercase tracking-widest text-ink outline-none focus:border-brand-500"
                />
              </label>
            )}

            {error && (
              <p className="rounded-lg border border-urgent-500/40 bg-urgent-50 px-2 py-1.5 text-[11px] text-urgent-700">
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" className="w-full" disabled={!canSubmit}>
              {busy ? 'Working' : mode === 'create' ? 'Create meeting' : 'Join meeting'}
            </Button>
          </form>
        </Card>

        <Card title="Recent meetings" subtitle="Completed meetings stay here instead of reopening automatically.">
          {historyBusy ? (
            <p className="text-xs text-ink-muted">Loading your meetings…</p>
          ) : recentMeetings.length === 0 ? (
            <p className="text-xs text-ink-faint">Your recent meetings will appear here.</p>
          ) : (
            <ul className="space-y-1.5">
              {recentMeetings.slice(0, 8).map((meeting) => (
                <li key={meeting.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-2.5 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-ink">{meeting.title}</p>
                    <p className="text-[10px] text-ink-faint">
                      {new Date(meeting.created_at).toLocaleDateString()} · {meeting.status}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setError(null)
                      void loadActiveMeeting(meeting.id).catch((cause) => {
                        setError(cause instanceof Error ? cause.message : 'Could not open the meeting')
                      })
                    }}
                  >
                    {meeting.status === 'completed' ? 'View report' : 'Open'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
