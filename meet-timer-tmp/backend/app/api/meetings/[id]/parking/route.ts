import { z } from 'zod'
import { fail, json, preflight, readJson } from '../../../../../lib/http'
import { HttpError, requireUser } from '../../../../../lib/supabase'
import { meetingIdSchema, parse } from '../../../../../lib/validation'

export const runtime = 'nodejs'

const bodySchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(2000).optional().nullable(),
})

export async function OPTIONS(request: Request) {
  return preflight(request)
}

export async function POST(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client, user } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const body = parse(bodySchema, await readJson(request))

    const { data, error } = await client
      .from('parking_lot_items')
      .insert({
        meeting_id: meetingId,
        title: body.title,
        description: body.description ?? null,
        created_by: user.id,
      })
      .select()
      .single()

    if (error) {
      if (error.code === '42501') throw new HttpError(403, 'Only meeting participants may add parking items')
      throw new HttpError(400, error.message, error.code)
    }

    await client.rpc('bump_meeting_state', {
      p_meeting_id: meetingId,
      p_event_type: 'PARKING_ITEM_ADDED',
      p_payload: { parkingItemId: data.id, title: data.title },
    })

    return json(request, { parkingItem: data }, 201)
  } catch (error) {
    return fail(request, error)
  }
}

const patchSchema = z.object({
  status: z.enum(['pending', 'added_to_agenda', 'deferred', 'resolved', 'discarded']).optional(),
  agendaItemId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().max(2000).optional().nullable(),
})

export async function PATCH(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const url = new URL(request.url)
    const itemId = parse(z.string().uuid(), url.searchParams.get('itemId'))
    const body = parse(patchSchema, await readJson(request))

    const update: Record<string, unknown> = {}
    if (body.status) update.status = body.status
    if (body.agendaItemId !== undefined) update.agenda_item_id = body.agendaItemId
    if (body.title) update.title = body.title
    if (body.description !== undefined) update.description = body.description
    if (Object.keys(update).length === 0) throw new HttpError(422, 'No parking item changes supplied')

    const { data, error } = await client
      .from('parking_lot_items')
      .update(update)
      .eq('id', itemId)
      .eq('meeting_id', meetingId)
      .select()
      .single()

    if (error) {
      if (error.code === '42501') throw new HttpError(403, 'Only meeting participants may update parking items')
      if (error.code === 'PGRST116') throw new HttpError(404, 'Parking item not found')
      throw new HttpError(400, error.message, error.code)
    }

    await client.rpc('bump_meeting_state', {
      p_meeting_id: meetingId,
      p_event_type: 'PARKING_ITEM_UPDATED',
      p_payload: { parkingItemId: data.id, status: data.status },
    })

    return json(request, { parkingItem: data })
  } catch (error) {
    return fail(request, error)
  }
}

export async function DELETE(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const itemId = parse(z.string().uuid(), new URL(request.url).searchParams.get('itemId'))
    const { error } = await client
      .from('parking_lot_items')
      .delete()
      .eq('id', itemId)
      .eq('meeting_id', meetingId)
    if (error) throw new HttpError(error.code === '42501' ? 403 : 400, error.message, error.code)
    await client.rpc('bump_meeting_state', {
      p_meeting_id: meetingId,
      p_event_type: 'PARKING_ITEM_UPDATED',
      p_payload: { parkingItemId: itemId, deleted: true },
    })
    return json(request, { ok: true })
  } catch (error) {
    return fail(request, error)
  }
}
