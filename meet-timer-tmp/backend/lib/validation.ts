import { z } from 'zod'
import { HttpError } from './supabase'

export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input)
  if (!result.success) {
    const first = result.error.issues[0]
    const where = first?.path.join('.')
    const message = first
      ? where
        ? `${where}: ${first.message}`
        : first.message
      : 'Invalid request'
    throw new HttpError(400, 'VALIDATION_FAILED', message)
  }
  return result.data
}

const joinCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/, 'Join code must look like ABCD-2345')

export const createMeetingSchema = z.object({
  title: z.string().trim().min(1).max(200),
  plannedDuration: z.number().int().min(60).max(86_400),
  meetUrl: z.string().url().optional().nullable(),
  scheduledAt: z.string().datetime().optional().nullable(),
  agenda: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(300),
        description: z.string().max(2000).optional().nullable(),
        allocatedDuration: z.number().int().min(0).max(86_400),
      }),
    )
    .max(100)
    .default([]),
})

export const joinSchema = z.object({ joinCode })

export const meetingIdSchema = z.string().uuid()
