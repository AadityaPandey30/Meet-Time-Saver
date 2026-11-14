import { fail, json, preflight, readJson } from '../../../../lib/http'
import { HttpError, requireUser } from '../../../../lib/supabase'
import { joinSchema, parse } from '../../../../lib/validation'

export const runtime = 'nodejs'

export async function OPTIONS(request: Request) {
  return preflight(request)
}

/**
 * Join by code. The RPC is SECURITY DEFINER so a participant can resolve a code
 * without SELECT rights to enumerate meeting_sessions.
 */
export async function POST(request: Request) {
  try {
    const { client, user } = await requireUser(request)
    const { joinCode } = parse(joinSchema, await readJson(request))

    const { data, error } = await client.rpc('join_meeting_by_code', { p_join_code: joinCode })

    if (error) {
      // P0002 = unknown code, P0001 = meeting ended. Both are 404 to the caller so
      // the response cannot be used to tell valid codes from ended meetings.
      if (error.code === 'P0002' || error.code === 'P0001') {
        throw new HttpError(404, 'No joinable meeting matches that code')
      }
      throw new HttpError(400, error.message, error.code)
    }

    return json(request, {
      meeting: data,
      role: data.created_by === user.id ? 'organizer' : 'participant',
      userId: user.id,
    })
  } catch (error) {
    return fail(request, error)
  }
}
