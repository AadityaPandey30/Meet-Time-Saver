import { fail, json, preflight } from '../../../lib/http'
import { requireUser, userClient } from '../../../lib/supabase'

export const runtime = 'nodejs'

export async function OPTIONS(request: Request) {
  return preflight(request)
}

/**
 * Phase 8 history. Runs entirely under the caller's JWT, so RLS decides what is
 * visible: meetings they organized plus meetings they joined. No admin client.
 */
export async function GET(request: Request) {
  try {
    const { user, token } = await requireUser(request)
    const client = userClient(token)

    const { data: memberships } = await client
      .from('meeting_participants')
      .select('meeting_id')
      .eq('user_id', user.id)

    const ids = (memberships ?? []).map((row) => row.meeting_id)
    if (ids.length === 0) return json(request, { meetings: [] })

    const { data, error } = await client
      .from('meeting_sessions')
      .select('id, title, status, planned_duration, accumulated_duration, started_at, ended_at, created_at, created_by, state_version')
      .in('id', ids)
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) throw error

    return json(request, {
      meetings: (data ?? []).map((row) => ({
        ...row,
        role: row.created_by === user.id ? 'organizer' : 'participant',
      })),
    })
  } catch (error) {
    return fail(request, error)
  }
}
