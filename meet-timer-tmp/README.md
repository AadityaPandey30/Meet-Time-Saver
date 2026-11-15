# MeetTime — Meeting Discipline Assistant

A Chrome (Manifest V3) extension for Google Meet that makes meeting duration, agenda
progress, discussion time, decisions and action items visible to everyone in the call.

It is **not** a recorder, transcriber, or AI note-taker. No audio, video, microphone or
camera streams are ever touched, and nothing is inferred or generated.

## Status

| Phase | Scope | State |
| --- | --- | --- |
| 1 | Extension foundation + complete UI | **Done** (mock data only) |
| 2 | Workspaces + Supabase auth | **Done** |
| 3 | Agenda manager + meeting timer | **Done** |
| 4 | Parking lot | **Done** |
| 5 | Decisions + action items | **Done** |
| 6 | Realtime sync + notifications | **Done** |
| 7 | Closure + reporting | Report view built from captured data |
| 8 | History + analytics | **Done** (history surface and report metrics) |
| 9 | Security, reliability, production | **In progress** (validation, RLS, CORS, and production builds are wired) |

## Architecture

Two surfaces, one state store, zero shared server polling:

- **Floating overlay** (`src/overlay/OverlayApp.tsx`) — a content script injected into
  `meet.google.com`. Draggable, minimizable, hides entirely if closed. Defaults to the
  top-right so it never covers Meet's bottom control bar.
- **Side panel** (`src/sidebar/PanelApp.tsx`) — the full workspace, opened via
  `chrome.sidePanel`. Tabs: Overview, Agenda, Parking, Outcomes, Report.

Both read the same `src/store/meetingStore.ts` and both render the same primitives from
`src/ui/`, so they cannot disagree about the current state. The side panel subscribes to
durable `meeting_events` through Supabase Realtime and rehydrates the shared store after
each event; reconnects use the same path.

The Overview tab includes a quick-capture composer for tasks, decisions, parked topics,
and unplanned agenda items. Chrome's speech recognition is used when available, with
typing as the fallback. The `Show floating timer` action explicitly reveals the overlay
on the active Google Meet tab.

### Timer discipline

No timer value is ever synced or persisted. `src/lib/time.ts` derives every displayed
number from `startedAt` + `accumulatedMs` + running state. Consequences:

- Pausing is exact — resuming adds the segment rather than counting wall clock.
- Tab suspension self-corrects on the next tick instead of drifting.
- Phase 6 only needs to broadcast `startedAt` / `accumulatedMs` / status, never a tick.

### Warnings

`src/lib/warnings.ts` derives warnings from the clock, so reconnecting clients cannot show
a stale "time is up" banner. Defaults: gentle at 80 % of a topic's allocation, urgent at
100 %, stronger at 200 %, plus meeting-level and pending-topic reminders. Thresholds are
configurable via `DEFAULT_THRESHOLDS` in `src/types/meeting.ts`. Nothing auto-advances a
topic.

### CSS isolation

`src/entry/mountShadowRoot.tsx` mounts React into a shadow root with the compiled
Tailwind sheet plus `all: initial` at the boundary. Meet's styles cannot reach in, ours
cannot leak out. The side panel uses the same path, so there is one rendering story.

## Layout

```
src/
  types/meeting.ts        Domain types (mirror the Phase 2 tables)
  lib/time.ts             Authoritative-timestamp clock math + formatters
  lib/warnings.ts         Derived warning thresholds
  lib/report.ts           Meeting report + transparent discipline score
  lib/mockData.ts         Phase 1 fixtures — deleted once Supabase hydration lands
  store/meetingStore.ts   Single shared store (useSyncExternalStore)
  hooks/                  Clock tick, drag behaviour
  ui/                     Button, Card, Badge, Progress, TimerDisplay,
                          AgendaRow, WarningBanner, NotificationToast, TopicTimeTable
  sections/               Agenda, Parking, Decisions, Actions, Report
  overlay/                Floating widget
  sidebar/                Side panel workspace
  entry/                  content.tsx, panel.tsx, mountShadowRoot.tsx, devPreview.tsx
  background/             MV3 service worker
```

## Development

```bash
npm install
npm run dev          # preview a surface: /?surface=panel or /?surface=overlay
npm run typecheck
npm run build        # emits dist/ — load this as an unpacked extension
npm run watch        # rebuild on change
```

**Load it:** `chrome://extensions` → enable Developer mode → *Load unpacked* → select
`dist/`. Open any Google Meet call; the overlay appears top-right and the toolbar button
opens the side panel.

The side panel is capped at 360px and uses a right-side icon rail so the workspace stays
usable in a narrow Chrome panel. Content capture is collaborative: participants can add
and update agenda entries, parked items, decisions, and action items. Only the organizer
can start, pause, resume, or end meeting/topic timers.

Permissions are deliberately minimal: `storage`, `sidePanel`, `notifications`, and `tabs`
for locating the active Meet tab, plus `scripting` only as a fallback when a Meet tab was
opened before the extension content script loaded. The host permission is limited to
`https://meet.google.com/*`. Set `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and
`VITE_SUPABASE_ANON_KEY` for the extension, and the backend Supabase/CORS variables in
`backend/.env.local`.

## Notes for the next phase

- Apply migrations in order, including `004_realtime_events.sql` and
  `005_collaborative_content.sql`, to publish durable
  meeting events to Supabase Realtime.
- All organizer mutations go through the backend routes and database functions/RLS; the
  client refreshes from the server instead of inventing timestamps or status.
- The history tab is available inside an active workspace and uses the authenticated
  `/api/history` route.
- `stateVersion` is already incremented on every mutation, ready for stale-state rejection.
