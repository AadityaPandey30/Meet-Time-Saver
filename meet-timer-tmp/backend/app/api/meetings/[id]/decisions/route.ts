import { z } from 'zod'
import { fail, json, preflight, readJson } from '../../../../../lib/http'
import { HttpError, requireUser } from '../../../../../lib/supabase'
import { meetingIdSchema, parse } from '../../../../../lib/validation'

export const runtime = 'nodejs'

const bodySchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(2000).optional().nullable(),
  agendaItemId: z.string().uuid().optional().nullable(),
})

export async function OPTIONS(request: Request) {
  return preflight(request)
}

export async function POST(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const body = parse(bodySchema, await readJson(request))

    const { data, error } = await client
      .from('meeting_records')
      .insert({
        meeting_id: meetingId,
        title: body.title,
        description: body.description ?? null,
        agenda_item_id: body.agendaItemId ?? null,
      })
      .select()
      .single()

    if (error) {
      if (error.code === '42501') throw new HttpError(403, 'Only meeting participants may record decisions')
      throw new HttpError(400, error.message, error.code)
    }

    await client.rpc('bump_meeting_state', {
      p_meeting_id: meetingId,
      p_event_type: 'DECISION_ADDED',
      p_payload: { decisionId: data.id, title: data.title },
    })

    return json(request, { decision: data }, 201)
  } catch (error) {
    return fail(request, error)
  }
}
