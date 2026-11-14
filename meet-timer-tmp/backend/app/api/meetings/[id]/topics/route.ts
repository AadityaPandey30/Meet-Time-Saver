import { fail, json, preflight, readJson } from '../../../../../lib/http'
import { HttpError, requireUser } from '../../../../../lib/supabase'
import { meetingIdSchema, parse } from '../../../../../lib/validation'
import { z } from 'zod'

export const runtime = 'nodejs'

const TOPIC_ACTIONS = {
  start: 'start_agenda_item',
  complete: 'complete_agenda_item',
  skip: 'skip_agenda_item',
} as const

const bodySchema = z.object({
  action: z.enum(['start', 'complete', 'skip', 'reorder', 'add']),
  agendaItemId: z.string().uuid().optional(),
  orderedIds: z.array(z.string().uuid()).optional(),
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().max(2000).optional().nullable(),
  allocatedDuration: z.number().int().min(0).max(86_400).optional(),
  isUnplanned: z.boolean().optional(),
})

export async function OPTIONS(request: Request) {
  return preflight(request)
}

/** Topic transitions all run through DB functions so timestamps are authoritative. */
export async function POST(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const body = parse(bodySchema, await readJson(request))

    if (body.action === 'add') {
      const { data: last } = await client
        .from('agenda_items')
        .select('position')
        .eq('meeting_id', meetingId)
        .order('position', { ascending: false })
        .limit(1)
        .maybeSingle()

      const { data, error } = await client
        .from('agenda_items')
        .insert({
          meeting_id: meetingId,
          title: body.title!,
          description: body.description ?? null,
          allocated_duration: body.allocatedDuration ?? 300,
          position: (last?.position ?? -1) + 1,
          is_unplanned: body.isUnplanned ?? false,
        })
        .select()
        .single()

      if (error) {
        if (error.code === '42501') throw new HttpError(403, 'Only the organizer may edit the agenda')
        throw new HttpError(400, error.message, error.code)
      }

      await client.rpc('bump_meeting_state', {
        p_meeting_id: meetingId,
        p_event_type: 'AGENDA_UPDATED',
        p_payload: { added: data.id },
      })

      return json(request, { agendaItem: data }, 201)
    }

    if (body.action === 'reorder') {
      if (!body.orderedIds?.length) throw new HttpError(422, 'orderedIds is required for reorder')
      const { error } = await client.rpc('reorder_agenda', {
        p_meeting_id: meetingId,
        p_ordered_ids: body.orderedIds,
      })
      if (error) throw mapError(error)
      return json(request, { ok: true })
    }

    if (!body.agendaItemId) throw new HttpError(422, 'agendaItemId is required')

    const { data, error } = await client.rpc(TOPIC_ACTIONS[body.action], {
      p_meeting_id: meetingId,
      p_agenda_item_id: body.agendaItemId,
    })

    if (error) throw mapError(error)
    return json(request, { session: data })
  } catch (error) {
    return fail(request, error)
  }
}

function mapError(error: { code?: string; message: string }): HttpError {
  if (error.code === '42501') return new HttpError(403, error.message)
  if (error.code === 'P0002') return new HttpError(404, error.message)
  return new HttpError(400, error.message, error.code)
}
