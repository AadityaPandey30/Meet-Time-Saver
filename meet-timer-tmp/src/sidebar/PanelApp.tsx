import { useEffect, useMemo, useState } from 'react'
import { controlMeeting, startTopic, updateActionStatus } from '../app/commands'
import { leaveMeeting, retry, restoreSession } from '../app/session'
import { currentUser, signOut, type AuthResult } from '../backend/auth'
import { useClockTick } from '../hooks/useClockTick'
import { useMeetingRealtime } from '../hooks/useMeetingRealtime'
import { buildReport } from '../lib/report'
import { currentTopic, formatClock, meetingElapsedMs, meetingProgress, meetingRemainingMs, topicProgress } from '../lib/time'
import { computeWarnings, pendingTopics } from '../lib/warnings'
import { meetingStore, useMeetingState } from '../store/meetingStore'
import { AgendaSection } from '../sections/AgendaSection'
import { ActionsSection, DecisionsSection, } from '../sections/OutcomesSection'
import { ParkingSection } from '../sections/ParkingSection'
import { ReportView } from '../sections/ReportView'
import { HistorySection } from '../sections/HistorySection'
import { QuickCapture } from '../sections/QuickCapture'
import { Badge } from '../ui/Badge'
import { AuthPanel } from './AuthPanel'
import { StartPanel } from './StartPanel'
import { Icon } from '../ui/Icon'
import { Button, IconButton } from '../ui/Button'
import { Card, EmptyState } from '../ui/Card'
import { ProgressRing } from '../ui/Progress'
import { TimerDisplay } from '../ui/TimerDisplay'
import { WarningBanner } from '../ui/WarningBanner'
import { NotificationToast } from '../ui/NotificationToast'

type Tab = 'meeting' | 'agenda' | 'parking' | 'outcomes' | 'report' | 'history'

const TABS: { id: Tab; label: string }[] = [
  { id: 'meeting', label: 'Overview' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'parking', label: 'Parking' },
  { id: 'outcomes', label: 'Outcomes' },
  { id: 'report', label: 'Report' },
  { id: 'history', label: 'History' },
]

export function PanelApp() {
  useClockTick()
  const { meeting, now, role, status, error } = useMeetingState()
  useMeetingRealtime(meeting?.id ?? null)
  const [tab, setTab] = useState<Tab>('meeting')
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [confirmSwitch, setConfirmSwitch] = useState(false)
  const [meetingNotice, setMeetingNotice] = useState<string | null>(null)
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null)

  // `undefined` = still checking for a stored Supabase session.
  const [user, setUser] = useState<AuthResult | null | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const session = await currentUser().catch(() => null)
      if (cancelled) return
      setUser(session)
      if (session) await restoreSession()
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const timerReadOnly = role !== 'organizer'
  const warnings = useMemo(() => (meeting ? computeWarnings(meeting, now) : []), [meeting, now])
  const report = useMemo(() => (meeting ? buildReport(meeting, now) : null), [meeting, now])
  if (user === undefined) {
    return (
      <div className="mt-root flex min-h-screen items-center justify-center bg-surface-sunken p-6">
        <p className="text-xs text-ink-muted">Checking session</p>
      </div>
    )
  }

  if (user === null) {
    return (
      <AuthPanel
        onSignedIn={async () => {
          const session = await currentUser()
          setUser(session)
          if (session) await restoreSession()
        }}
      />
    )
  }

  if (!meeting) {
    return (
      <StartPanel
        email={user.email}
        notice={meetingNotice}
        onSignOut={async () => {
          await leaveMeeting()
          await signOut()
          setUser(null)
        }}
      />
    )
  }

  const topic = currentTopic(meeting)
  const elapsed = meetingElapsedMs(meeting, now)
  const remaining = meetingRemainingMs(meeting, now)
  const progress = meetingProgress(meeting, now)
  const tone = progress >= 1 ? 'urgent' : progress >= 0.8 ? 'gentle' : 'neutral'
  const pending = pendingTopics(meeting)
  const pendingParking = meeting.parkingLot.filter((item) => item.status === 'pending').length

  return (
    <div className="mt-root min-h-screen bg-surface-sunken text-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-surface px-3 pb-0 pt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[13px] font-semibold">{meeting.title}</span>
              <Badge tone={timerReadOnly ? 'neutral' : 'brand'}>{timerReadOnly ? 'Participant' : 'Organizer'}</Badge>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-ink-faint">
              {meeting.joinCode} · v{meeting.stateVersion}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <IconButton
              label="Show floating timer"
              onClick={async () => {
                setWorkspaceNotice(null)
                try {
                  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
                    setWorkspaceNotice('The floating timer is available after loading MeetTime as an extension.')
                    return
                  }
                  const response = await chrome.runtime.sendMessage({ type: 'SHOW_OVERLAY' }) as
                    | { ok?: boolean; error?: string }
                    | undefined
                  if (!response?.ok) {
                    setWorkspaceNotice(response?.error ?? 'The floating timer could not be opened.')
                  }
                } catch {
                  setWorkspaceNotice('Reload the Google Meet tab, then try Show floating timer again.')
                }
              }}
            >
              <Icon name="float" />
            </IconButton>
            <IconButton
              label="Switch meeting"
              onClick={async () => {
                if (meeting.clock.status === 'active' || meeting.clock.status === 'paused') {
                  setConfirmSwitch(true)
                  return
                }
                await leaveMeeting()
                setMeetingNotice('Meeting closed. Start a new meeting or reopen one from your recent meetings.')
              }}
            >
              <Icon name="switch" />
            </IconButton>
            <IconButton
              label="Sign out"
              onClick={async () => {
                await leaveMeeting()
                await signOut()
                setUser(null)
              }}
            >
              <Icon name="signout" />
            </IconButton>
          </div>
        </div>

        <div className="group fixed right-2 top-24 z-20 flex flex-col items-end gap-1" aria-label="Section navigation">
          <button
            type="button"
            aria-label="Open section navigation"
            aria-haspopup="menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line/70 bg-surface/55 text-ink-muted shadow-sm backdrop-blur transition-all duration-150 hover:bg-surface/90 hover:text-ink group-focus-within:bg-surface/90 group-focus-within:text-ink"
          >
            <Icon name={tab === 'meeting' ? 'overview' : tab} />
          </button>
          <nav
            className="pointer-events-none flex max-h-0 -translate-y-1 flex-col items-center gap-1 overflow-hidden rounded-2xl border border-line bg-surface/95 p-0 opacity-0 shadow-panel backdrop-blur transition-all duration-150 group-hover:pointer-events-auto group-hover:max-h-[20rem] group-hover:translate-y-0 group-hover:p-1 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:max-h-[20rem] group-focus-within:translate-y-0 group-focus-within:p-1 group-focus-within:opacity-100"
            aria-label="Sections"
          >
            {TABS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setTab(entry.id)}
                aria-current={tab === entry.id}
                className={[
                  'group/nav relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-medium transition-colors',
                  tab === entry.id
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-ink-muted hover:bg-surface-sunken hover:text-ink',
                ].join(' ')}
                title={entry.label}
              >
                <Icon name={entry.id === 'meeting' ? 'overview' : entry.id} />
                <span className="pointer-events-none absolute right-10 top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-[10px] font-medium text-white shadow-panel group-hover/nav:block">
                  {entry.label}
                </span>
                {entry.id === 'parking' && pendingParking > 0 && (
                  <span className="absolute right-0 top-0 rounded-full bg-warn-50 px-1 text-[9px] leading-3 text-warn-700">
                    {pendingParking}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="space-y-3 p-3">
        {workspaceNotice && (
          <div className="rounded-xl border border-warn-200 bg-warn-50 px-2.5 py-2 text-[11px] text-warn-700">
            {workspaceNotice}
          </div>
        )}
        {error && status === 'error' && (
          <div className="rounded-xl border border-urgent-500/40 bg-urgent-50 px-2 py-1.5 text-[11px] text-urgent-700">
            <span>{error}</span>
            <Button size="sm" variant="ghost" onClick={() => void retry()}>
              Retry
            </Button>
          </div>
        )}
        {warnings.length > 0 && (
          <>
            <WarningBanner warnings={warnings} />
            <NotificationToast warnings={warnings.slice(0, 1)} />
          </>
        )}

        {tab === 'meeting' && (
          <>
            <div className="rounded-2xl bg-gradient-to-r from-brand-600 to-brand-500 px-3.5 py-3 text-white shadow-panel">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">MeetTime workspace</p>
              <div className="mt-1 flex items-end justify-between gap-3">
                <div>
                  <h1 className="text-base font-semibold">Keep the conversation moving.</h1>
                  <p className="mt-0.5 text-xs text-white/75">Capture outcomes without leaving the meeting.</p>
                </div>
                <span className="shrink-0 rounded-full bg-white/15 px-2 py-1 text-[10px] font-medium text-white">
                  Floating timer on
                </span>
              </div>
            </div>
            <QuickCapture meeting={meeting} readOnly={false} canControlTopic={!timerReadOnly} />
            <Card title="Meeting clock">
              <div className="flex items-start gap-3">
                <ProgressRing value={progress} tone={tone} size={56} stroke={5}>
                  <span className="text-[10px] font-semibold tabular-nums text-ink-muted">
                    {Math.round(Math.min(1, Math.max(0, progress)) * 100)}%
                  </span>
                </ProgressRing>
                <div className="min-w-0 flex-1">
                  <TimerDisplay
                    elapsedMs={elapsed}
                    remainingMs={remaining}
                    progress={progress}
                    tone={tone}
                    running={meeting.clock.status === 'active'}
                  />
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Badge tone={meeting.clock.status === 'active' ? 'ok' : 'neutral'}>
                  {meeting.clock.status}
                </Badge>
                <span className="text-[11px] text-ink-faint">
                  planned {formatClock(meeting.clock.plannedDurationMs)}
                </span>
              </div>
              {!timerReadOnly && meeting.clock.status !== 'completed' && (
                <div className="mt-2 flex gap-1.5">
                  {meeting.clock.status === 'active' ? (
                    <Button size="sm" variant="secondary" onClick={() => void controlMeeting(meeting.id, 'pause')}>
                      Pause
                    </Button>
                  ) : meeting.clock.status === 'upcoming' || meeting.clock.status === 'paused' ? (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        void controlMeeting(meeting.id, meeting.clock.status === 'paused' ? 'resume' : 'start')
                      }
                    >
                      {meeting.clock.status === 'paused' ? 'Resume timer' : 'Start timer'}
                    </Button>
                  ) : null}
                  <Button size="sm" variant="danger" onClick={() => setConfirmEnd(true)}>
                    End
                  </Button>
                </div>
              )}
              {meeting.clock.status === 'completed' && (
                <div className="mt-2 rounded-xl border border-line bg-surface-sunken px-2.5 py-2 text-xs text-ink-muted">
                  This meeting is complete. Its report is available in the Report tab, and it will not reopen automatically.
                </div>
              )}
            </Card>

            <Card title="Current topic">
              {topic ? (
                <>
                  <p className="text-[13px] font-semibold text-ink">{topic.title}</p>
                  <p className="mt-1 flex justify-between font-mono text-[11px] tabular-nums text-ink-muted">
                    <span>{formatClock(topicProgress(topic, now) * topic.allocatedMs)} used</span>
                    <span>of {formatClock(topic.allocatedMs)}</span>
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${Math.min(100, topicProgress(topic, now) * 100)}%` }}
                    />
                  </div>
                </>
              ) : (
                <EmptyState>No topic is running.</EmptyState>
              )}
            </Card>

            <Card title="Session">
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <Stat value={String(pending.length)} label="Pending" />
                <Stat value={String(pendingParking)} label="Parked" />
                <Stat value={String(meeting.actionItems.filter((i) => i.status !== 'completed').length)} label="Open acts" />
              </div>
              <div className="mt-2.5">
                <p className="mb-1 text-[11px] uppercase tracking-wide text-ink-faint">Participants</p>
                <ul className="space-y-1">
                  {meeting.participants.map((person) => (
                    <li key={person.id} className="flex items-center justify-between text-xs">
                      <span className="truncate text-ink">{person.name}</span>
                      <span className="flex items-center gap-1 text-[11px] text-ink-faint">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${person.online ? 'bg-ok-400' : 'bg-line'}`}
                          aria-hidden
                        />
                        {person.role === 'organizer' ? 'organizer' : person.online ? 'online' : 'offline'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </>
        )}

        {tab === 'agenda' && (
          <AgendaSection
            agenda={meeting.agenda}
            now={now}
            currentId={meeting.currentAgendaItemId}
            tone={tone}
            meetingId={meeting.id}
            readOnly={timerReadOnly}
            onActivate={(id) => void startTopic(meeting.id, id)}
          />
        )}

        {tab === 'parking' && <ParkingSection items={meeting.parkingLot} now={now} meetingId={meeting.id} readOnly={false} />}

        {tab === 'outcomes' && (
          <>
            <DecisionsSection decisions={meeting.decisions} meetingId={meeting.id} readOnly={false} />
            <ActionsSection
              decisions={meeting.decisions}
              actionItems={meeting.actionItems}
              meetingId={meeting.id}
              readOnly={false}
              onCycleActionStatus={(id, next) => void updateActionStatus(meeting.id, id, next)}
            />
          </>
        )}

        {tab === 'report' && report && <ReportView report={report} />}
        {tab === 'history' && <HistorySection />}
      </main>

      <footer className="border-t border-line bg-surface px-3 py-2 text-[10px] text-ink-faint">
        Server-owned clock · sequenced state
      </footer>

      {confirmEnd && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-line bg-surface p-4 shadow-xl">
            <h2 className="text-sm font-semibold text-ink">End this meeting?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              This stops the timer and marks the meeting complete. You can still view its report later, but it cannot be resumed.
            </p>
            <div className="mt-4 flex justify-end gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => setConfirmEnd(false)}>
                Keep meeting
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  setConfirmEnd(false)
                  await controlMeeting(meeting.id, 'end')
                  if (meetingStore.getSnapshot().meeting?.clock.status === 'completed') {
                    await leaveMeeting()
                    setMeetingNotice('Meeting ended. Start a new meeting or reopen this one from your recent meetings.')
                  }
                }}
              >
                End meeting
              </Button>
            </div>
          </div>
        </div>
      )}

      {confirmSwitch && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-line bg-surface p-4 shadow-xl">
            <h2 className="text-sm font-semibold text-ink">Switch meetings?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              This only leaves the workspace. The current timer will keep its server state, and you can reopen it from Recent meetings.
            </p>
            <div className="mt-4 flex justify-end gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => setConfirmSwitch(false)}>
                Stay here
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={async () => {
                  setConfirmSwitch(false)
                  await leaveMeeting()
                  setMeetingNotice('Meeting closed. Start a new meeting or reopen one from your recent meetings.')
                }}
              >
                Switch meetings
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-surface-sunken px-2 py-1.5">
      <p className="font-mono text-sm font-semibold tabular-nums text-ink">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-ink-faint">{label}</p>
    </div>
  )
}
