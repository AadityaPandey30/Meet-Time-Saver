import { fail, json, preflight } from '../../../../lib/http'
import { HttpError, requireMember, requireUser } from '../../../../lib/supabase'
import { meetingIdSchema, parse } from '../../../../lib/validation'

export const runtime = 'nodejs'

export async function OPTIONS(request: Request) {
  return preflight(request)
}

/**
 * Returns the full meeting bundle both surfaces hydrate from. Membership is
 * checked server-side; the follow-up queries still run under RLS via the
 * caller's JWT, so a forged meetingId cannot leak another team's data.
 */
export async function GET(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client, user } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)

    await requireMember(meetingId, user.id)

    const [session, agenda, parking, decisions, actions, participants] = await Promise.all([
      client.from('meeting_sessions').select('*').eq('id', meetingId).single(),
      client.from('agenda_items').select('*').eq('meeting_id', meetingId).order('position'),
      client.from('parking_lot_items').select('*').eq('meeting_id', meetingId).order('created_at'),
      client.from('meeting_records').select('*').eq('meeting_id', meetingId).order('created_at'),
      client.from('action_items').select('*').eq('meeting_id', meetingId).order('created_at'),
      client.from('meeting_participants').select('*').eq('meeting_id', meetingId),
    ])

    const firstError = [session, agenda, parking, decisions, actions, participants].find((r) => r.error)?.error
    if (firstError) throw new HttpError(500, firstError.message, firstError.code)

    const profileIds = participants.data!.map((row) => row.user_id)
    const { data: profiles, error: profileError } = await client
      .from('users')
      .select('id, display_name, email')
      .in('id', profileIds)

    if (profileError) throw new HttpError(500, profileError.message, profileError.code)

    const displayNames = Object.fromEntries(
      (profiles ?? []).map((profile) => [profile.id, profile.display_name || profile.email]),
    )

    return json(request, {
      session: session.data,
      agenda: agenda.data,
      parking: parking.data,
      decisions: decisions.data,
      actions: actions.data,
      participants: participants.data,
      displayNames,
      role: session.data!.created_by === user.id ? 'organizer' : 'participant',
      userId: user.id,
    })
  } catch (error) {
    return fail(request, error)
  }
}
