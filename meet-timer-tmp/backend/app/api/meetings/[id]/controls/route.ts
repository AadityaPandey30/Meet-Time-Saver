import { fail, json, preflight, readJson } from '../../../../../lib/http'
import { HttpError, requireUser } from '../../../../../lib/supabase'
import { meetingIdSchema, parse } from '../../../../../lib/validation'
import { z } from 'zod'

export const runtime = 'nodejs'

/**
 * Single entry point for organizer controls. The RPC name is an allowlist,
 * never client-supplied, and each RPC re-checks organizer rights inside the
 * database transaction (defence in depth: RLS + function guard).
 */
const ACTIONS = {
  start: 'start_meeting',
  pause: 'pause_meeting',
  resume: 'resume_meeting',
  end: 'end_meeting',
} as const

type ActionName = keyof typeof ACTIONS

const controlSchema = z.object({ action: z.enum(['start', 'pause', 'resume', 'end']) })

export async function OPTIONS(request: Request) {
  return preflight(request)
}

export async function POST(request: Request, ctx: { params: { id: string } }) {
  try {
    await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const body = parse(controlSchema, await readJson(request))
    const action: ActionName = body.action

    if (!(action in ACTIONS)) {
      throw new HttpError(422, `action must be one of: ${Object.keys(ACTIONS).join(', ')}`)
    }

    const { client } = await requireUser(request)
    const { data, error } = await client.rpc(ACTIONS[action], { p_meeting_id: meetingId })

    if (error) {
      if (error.code === '42501') throw new HttpError(403, error.message)
      if (error.code === 'P0001') throw new HttpError(409, error.message)
      throw new HttpError(400, error.message, error.code)
    }

    return json(request, { session: data })
  } catch (error) {
    return fail(request, error)
  }
}
