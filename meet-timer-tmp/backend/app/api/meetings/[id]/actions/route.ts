import { z } from 'zod'
import { fail, json, preflight, readJson } from '../../../../../lib/http'
import { HttpError, requireUser } from '../../../../../lib/supabase'
import { meetingIdSchema, parse } from '../../../../../lib/validation'

export const runtime = 'nodejs'

const createSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(2000).optional().nullable(),
  assigneeName: z.string().trim().min(1).max(120),
  assigneeUserId: z.string().uuid().optional().nullable(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
})

export async function OPTIONS(request: Request) {
  return preflight(request)
}

export async function POST(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const body = parse(createSchema, await readJson(request))

    const { data, error } = await client
      .from('action_items')
      .insert({
        meeting_id: meetingId,
        title: body.title,
        description: body.description ?? null,
        assignee_name: body.assigneeName,
        assignee_user_id: body.assigneeUserId ?? null,
        due_date: body.dueDate ?? null,
      })
      .select()
      .single()

    if (error) {
      if (error.code === '42501') throw new HttpError(403, 'Only the organizer may create action items')
      throw new HttpError(400, error.message, error.code)
    }

    await client.rpc('bump_meeting_state', {
      p_meeting_id: meetingId,
      p_event_type: 'ACTION_ITEM_CREATED',
      p_payload: { actionItemId: data.id, title: data.title },
    })

    return json(request, { actionItem: data }, 201)
  } catch (error) {
    return fail(request, error)
  }
}

const patchSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'completed']),
})

/**
 * Status updates are allowed for the organizer and for the assignee, which RLS
 * enforces (actions_update_assignee). No extra check here on purpose — the
 * database is the single authority.
 */
export async function PATCH(request: Request, ctx: { params: { id: string } }) {
  try {
    const { client } = await requireUser(request)
    const meetingId = parse(meetingIdSchema, ctx.params.id)
    const itemId = parse(z.string().uuid(), new URL(request.url).searchParams.get('itemId'))
    const body = parse(patchSchema, await readJson(request))

    const { data, error } = await client
      .from('action_items')
      .update({ status: body.status })
      .eq('id', itemId)
      .eq('meeting_id', meetingId)
      .select()
      .single()

    if (error) {
      if (error.code === '42501') throw new HttpError(403, 'Not allowed to update this action item')
      if (error.code === 'PGRST116') throw new HttpError(404, 'Action item not found')
      throw new HttpError(400, error.message, error.code)
    }

    await client.rpc('bump_meeting_state', {
      p_meeting_id: meetingId,
      p_event_type: 'ACTION_ITEM_UPDATED',
      p_payload: { actionItemId: data.id, status: data.status },
    })

    return json(request, { actionItem: data })
  } catch (error) {
    return fail(request, error)
  }
}
