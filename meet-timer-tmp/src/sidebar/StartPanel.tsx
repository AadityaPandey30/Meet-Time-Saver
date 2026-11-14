import { useState } from 'react'
import { joinByCode, startMeeting } from '../app/session'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'

interface StartPanelProps {
  email: string
  onSignOut: () => void
}

type Mode = 'create' | 'join'

/** Shown when signed in but not yet in a meeting: the only two ways in. */
export function StartPanel({ email, onSignOut }: StartPanelProps) {
  const [mode, setMode] = useState<Mode>('create')
  const [title, setTitle] = useState('')
  const [minutes, setMinutes] = useState('30')
  const [agenda, setAgenda] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

        <Card>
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
                  <span className="mb-0.5 block text-[11px] text-ink-faint">Duration (minutes)</span>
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
                  <span className="mb-0.5 block text-[11px] text-ink-faint">Agenda, one topic per line</span>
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
              {busy ? 'Working' : mode === 'create' ? 'Create and start' : 'Join'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
