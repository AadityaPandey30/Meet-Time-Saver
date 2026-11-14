import type { Meeting } from '../types/meeting'

const MINUTE = 60_000

// Phase 1 only. Everything here is replaced by Supabase hydration in Phase 2.
// Timestamps are relative to load time so the demo always looks live.

export function createMockMeeting(now = Date.now()): Meeting {
  const islandStart = new Date(now - 6 * MINUTE - 12_000).toISOString()
  const islandDone = new Date(now - 2 * MINUTE).toISOString()

  return {
    id: 'm-0001',
    joinCode: 'MT-4Q7K-9XP2',
    title: 'Q3 Roadmap Review',
    scheduledAt: new Date(now - 18 * MINUTE).toISOString(),
    meetUrl: 'https://meet.google.com/abc-defg-hij',
    clock: {
      status: 'active',
      startedAt: new Date(now - 18 * MINUTE).toISOString(),
      accumulatedMs: 0,
      plannedDurationMs: 30 * MINUTE,
    },
    currentAgendaItemId: 'a-2',
    stateVersion: 7,
    agenda: [
      {
        id: 'a-1',
        title: 'Welcome & goals for this session',
        allocatedMs: 2 * MINUTE,
        status: 'completed',
        order: 0,
        unplanned: false,
        startedAt: islandStart,
        accumulatedMs: 2 * MINUTE + 12_000,
        completedAt: islandDone,
      },
      {
        id: 'a-2',
        title: 'Roadmap priorities: search',
        allocatedMs: 8 * MINUTE,
        status: 'active',
        order: 1,
        unplanned: false,
        startedAt: islandDone,
        accumulatedMs: 0,
      },
      {
        id: 'a-3',
        title: 'Roadmap priorities: billing',
        allocatedMs: 7 * MINUTE,
        status: 'pending',
        order: 2,
        unplanned: false,
        startedAt: null,
        accumulatedMs: 0,
      },
      {
        id: 'a-4',
        title: 'Unplanned: vendor migration question',
        allocatedMs: 4 * MINUTE,
        status: 'pending',
        order: 3,
        unplanned: true,
        startedAt: null,
        accumulatedMs: 0,
      },
      {
        id: 'a-5',
        title: 'Risks, owners & next steps',
        allocatedMs: 5 * MINUTE,
        status: 'pending',
        order: 4,
        unplanned: false,
        startedAt: null,
        accumulatedMs: 0,
      },
    ],
    parkingLot: [
      {
        id: 'p-1',
        title: 'Should we revisit the pricing experiment?',
        description: 'Raised during onboarding review — belongs in a dedicated session.',
        status: 'pending',
        createdAt: new Date(now - 9 * MINUTE).toISOString(),
      },
      {
        id: 'p-2',
        title: 'Hiring plan for the platform team',
        status: 'pending',
        createdAt: new Date(now - 4 * MINUTE).toISOString(),
      },
      {
        id: 'p-3',
        title: 'Design system token migration',
        status: 'deferred',
        createdAt: new Date(now - 14 * MINUTE).toISOString(),
      },
    ],
    decisions: [
      {
        id: 'd-1',
        title: 'Search gets priority over billing in Q3',
        description: 'Billing moves to Q4 unless a churn driver appears.',
        agendaItemId: 'a-2',
        createdAt: new Date(now - 3 * MINUTE).toISOString(),
      },
      {
        id: 'd-2',
        title: 'Keep the weekly roadmap slot at 30 minutes',
        agendaItemId: 'a-1',
        createdAt: new Date(now - 15 * MINUTE).toISOString(),
      },
    ],
    actionItems: [
      {
        id: 'x-1',
        title: 'Draft search scope one-pager',
        description: 'Include the ranking assumptions and the out-of-scope list.',
        assignee: 'Maya Chen',
        dueDate: new Date(now + 3 * 24 * 60 * MINUTE).toISOString().slice(0, 10),
        status: 'in_progress',
        createdAt: new Date(now - 3 * MINUTE).toISOString(),
      },
      {
        id: 'x-2',
        title: 'Confirm billing churn numbers with support',
        assignee: 'Tomas Ruiz',
        dueDate: new Date(now + 7 * 24 * 60 * MINUTE).toISOString().slice(0, 10),
        status: 'pending',
        createdAt: new Date(now - 14 * MINUTE).toISOString(),
      },
      {
        id: 'x-3',
        title: 'Share the Q3 calendar with stakeholders',
        assignee: 'Priya Nair',
        dueDate: new Date(now + 1 * 24 * 60 * MINUTE).toISOString().slice(0, 10),
        status: 'completed',
        createdAt: new Date(now - 14 * MINUTE).toISOString(),
      },
    ],
    participants: [
      { id: 'u-1', name: 'You (organizer)', role: 'organizer', online: true },
      { id: 'u-2', name: 'Maya Chen', role: 'participant', online: true },
      { id: 'u-3', name: 'Tomas Ruiz', role: 'participant', online: true },
      { id: 'u-4', name: 'Priya Nair', role: 'participant', online: false },
    ],
  }
}
