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

const updateSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(2000).optional().nullable(),
})

export async function PATCH(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const decisionId = parse(z.string().uuid(), new URL(request.url).searchParams.get('decisionId'))
    const body = parse(updateSchema, await readJson(request))
    const { data, error } = await client
      .from('meeting_records')
      .update({ title: body.title, description: body.description ?? null })
      .eq('id', decisionId)
      .eq('meeting_id', meetingId)
      .select()
      .single()
    if (error) throw new HttpError(error.code === '42501' ? 403 : 400, error.message, error.code)
    await client.rpc('bump_meeting_state', {
      p_meeting_id: meetingId,
      p_event_type: 'DECISION_ADDED',
      p_payload: { decisionId: data.id, updated: true },
    })
    return json(request, { decision: data })
  } catch (error) {
    return fail(request, error)
  }
}

export async function DELETE(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const decisionId = parse(z.string().uuid(), new URL(request.url).searchParams.get('decisionId'))
    const { error } = await client
      .from('meeting_records')
      .delete()
      .eq('id', decisionId)
      .eq('meeting_id', meetingId)
    if (error) throw new HttpError(error.code === '42501' ? 403 : 400, error.message, error.code)
    await client.rpc('bump_meeting_state', {
      p_meeting_id: meetingId,
      p_event_type: 'DECISION_ADDED',
      p_payload: { decisionId, deleted: true },
    })
    return json(request, { ok: true })
  } catch (error) {
    return fail(request, error)
  }
}
