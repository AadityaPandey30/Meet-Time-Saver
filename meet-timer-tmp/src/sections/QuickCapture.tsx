import { useState } from 'react'
import { addActionItem, addDecision, addParkingItem, addTopic, completeTopic } from '../app/commands'
import { useSpeechInput } from '../hooks/useSpeechInput'
import type { Meeting } from '../types/meeting'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Icon } from '../ui/Icon'

type CaptureType = 'action' | 'decision' | 'parking' | 'topic'

const CAPTURE_TYPES: { id: CaptureType; label: string; hint: string }[] = [
  { id: 'action', label: 'Task', hint: 'Assign a next step' },
  { id: 'decision', label: 'Decision', hint: 'Record an outcome' },
  { id: 'parking', label: 'Park', hint: 'Save it for later' },
  { id: 'topic', label: 'Topic', hint: 'Add or finish agenda work' },
]

export function QuickCapture({
  meeting,
  readOnly,
  canControlTopic = !readOnly,
}: {
  meeting: Meeting
  readOnly: boolean
  canControlTopic?: boolean
}) {
  const [type, setType] = useState<CaptureType>('action')
  const [text, setText] = useState('')
  const [assignee, setAssignee] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [busy, setBusy] = useState(false)
  const speech = useSpeechInput((transcript) => setText((current) => (current ? `${current} ${transcript}` : transcript)))

  const currentTopic = meeting.currentAgendaItemId
    ? meeting.agenda.find((item) => item.id === meeting.currentAgendaItemId)
    : undefined

  async function submit() {
    if (readOnly || !text.trim()) return
    setBusy(true)
    try {
      if (type === 'action') {
        await addActionItem(meeting.id, {
          title: text.trim(),
          assigneeName: assignee.trim() || 'Unassigned',
          dueDate: dueDate || undefined,
        })
      } else if (type === 'decision') {
        await addDecision(meeting.id, text.trim())
      } else if (type === 'parking') {
        await addParkingItem(meeting.id, text.trim())
      } else {
        await addTopic(meeting.id, { title: text.trim(), allocatedDuration: 300, isUnplanned: true })
      }
      setText('')
      setAssignee('')
      setDueDate('')
    } finally {
      setBusy(false)
    }
  }

  async function finishCurrentTopic() {
    if (!currentTopic || readOnly || !canControlTopic) return
    setBusy(true)
    try {
      await completeTopic(meeting.id, currentTopic.id)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      title="Quick capture"
      subtitle="Speak or type it once. MeetTime routes it to the right place."
      className="border-brand-200 bg-gradient-to-br from-brand-50/80 to-surface"
    >
      <div className="grid grid-cols-4 gap-1">
        {CAPTURE_TYPES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            disabled={readOnly}
            onClick={() => setType(entry.id)}
            className={[
              'rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition-colors',
              type === entry.id ? 'bg-brand-500 text-white shadow-sm' : 'bg-surface text-ink-muted hover:text-ink',
            ].join(' ')}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[10px] text-ink-faint">{CAPTURE_TYPES.find((entry) => entry.id === type)?.hint}</p>
      <div className="mt-2 flex items-end gap-1.5">
        <div className="relative min-w-0 flex-1">
          <textarea
            rows={2}
            value={text}
            disabled={readOnly}
            onChange={(event) => setText(event.target.value)}
            placeholder={type === 'action' ? 'e.g. Send the launch brief to Priya' : 'Say what happened…'}
            className="w-full resize-none rounded-xl border border-line bg-surface px-2.5 py-2 pr-9 text-xs text-ink outline-none focus:border-brand-500"
          />
          <button
            type="button"
            disabled={!speech.supported || readOnly || speech.requestingPermission}
            onClick={() => void speech.toggle()}
            title={speech.supported ? (speech.listening ? 'Stop voice input' : 'Start voice input') : 'Voice input is not supported in this browser'}
            className={[
              'absolute bottom-1.5 right-1.5 rounded-lg p-1.5 text-xs transition-colors',
              speech.listening ? 'bg-danger-50 text-danger-700 animate-pulse' : 'text-ink-muted hover:bg-brand-50 hover:text-brand-600',
              !speech.supported || readOnly ? 'cursor-not-allowed opacity-40' : '',
            ].join(' ')}
          >
            <Icon name="mic" />
          </button>
        </div>
        <Button size="sm" variant="primary" disabled={readOnly || busy || !text.trim()} onClick={() => void submit()}>
          Save
        </Button>
      </div>
      {speech.requestingPermission && <p className="mt-1 text-[10px] text-ink-muted">Requesting microphone access…</p>}
      {speech.error && (
        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-danger-700">
          <div className="min-w-0">
            <p>{speech.error}</p>
            {speech.supported && (
              <p className="mt-1 break-all text-[9px] text-ink-faint">
                Extension site: {speech.microphoneOrigin}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <button
              type="button"
              className="font-semibold underline underline-offset-2"
              onClick={speech.openMicrophoneSettings}
            >
              Open settings
            </button>
            <button
              type="button"
              className="text-[9px] text-brand-700"
              onClick={() => void navigator.clipboard?.writeText(speech.microphoneOrigin)}
            >
              Copy site
            </button>
          </div>
        </div>
      )}
      {!speech.supported && <p className="mt-1 text-[10px] text-ink-faint">Voice input needs Chrome microphone access.</p>}
      {type === 'action' && (
        <div className="mt-1.5 flex gap-1.5">
          <input
            value={assignee}
            disabled={readOnly}
            onChange={(event) => setAssignee(event.target.value)}
            placeholder="Assignee (optional)"
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-[11px] text-ink outline-none focus:border-brand-500"
          />
          <input
            type="date"
            value={dueDate}
            disabled={readOnly}
            onChange={(event) => setDueDate(event.target.value)}
            className="rounded-lg border border-line bg-surface px-1.5 py-1.5 text-[11px] text-ink"
          />
        </div>
      )}
      {type === 'topic' && currentTopic && canControlTopic && (
        <Button size="sm" variant="secondary" className="mt-2 w-full" disabled={readOnly || busy} onClick={() => void finishCurrentTopic()}>
          Mark “{currentTopic.title}” done
        </Button>
      )}
    </Card>
  )
}
