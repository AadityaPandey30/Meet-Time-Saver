import { fail, json, preflight, readJson } from '../../../lib/http'
import { HttpError, requireUser } from '../../../lib/supabase'
import { createMeetingSchema, parse } from '../../../lib/validation'

export const runtime = 'nodejs'

export async function OPTIONS(request: Request) {
  return preflight(request)
}

/**
 * Lists the caller's meetings. Runs under their JWT so RLS decides visibility —
 * organizing memberships plus joined ones, newest first.
 */
export async function GET(request: Request) {
  try {
    const { user, client } = await requireUser(request)

    const { data: memberships } = await client
      .from('meeting_participants')
      .select('meeting_id')
      .eq('user_id', user.id)

    const ids = (memberships ?? []).map((row) => row.meeting_id)
    if (ids.length === 0) return json(request, { meetings: [] })

    const { data, error } = await client
      .from('meeting_sessions')
      .select('id, title, status, join_code, created_by, created_at, planned_duration, state_version')
      .in('id', ids)
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) throw new HttpError(400, error.message, error.code)

    return json(request, { meetings: data ?? [] })
  } catch (error) {
    return fail(request, error)
  }
}

/**
 * Creates a meeting through the SECURITY DEFINER RPC, so the join code is
 * minted server-side and the session, organizer membership, agenda rows and
 * audit event land in one transaction.
 */
export async function POST(request: Request) {
  try {
    const { client, user } = await requireUser(request)
    const payload = parse(createMeetingSchema, await readJson(request))

    const { data, error } = await client.rpc('create_meeting', {
      p_title: payload.title,
      p_planned_duration: payload.plannedDuration,
      p_meet_url: payload.meetUrl ?? null,
      p_scheduled_at: payload.scheduledAt ?? null,
      p_agenda: payload.agenda,
    })

    if (error) throw new HttpError(400, error.message, error.code)

    return json(
      request,
      {
        meeting: data,
        joinCode: data.join_code,
        joinUrl: `${new URL(request.url).origin}/join/${data.join_code}`,
        role: 'organizer' as const,
        userId: user.id,
      },
      201,
    )
  } catch (error) {
    return fail(request, error)
  }
}
