import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing env var ${name}`)
  return value
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message)
  }
}

/**
 * Admin client (service_role) — bypasses RLS. Used only for operations the
 * extension cannot be trusted with: join-code minting, membership validation
 * for history, and reading rows across meetings.
 */
export function adminClient(): SupabaseClient {
  return createClient(required(url, 'SUPABASE_URL'), required(serviceRoleKey, 'SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/**
 * User-scoped client: every query runs under the caller's JWT, so RLS applies
 * exactly as it would in the extension. Prefer this whenever a policy exists —
 * an admin client here would silently bypass organizer-only rules.
 */
export function userClient(accessToken: string): SupabaseClient {
  return createClient(required(url, 'SUPABASE_URL'), required(anonKey, 'SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function bearerToken(request: Request): string {
  const header = request.headers.get('authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) throw new HttpError(401, 'Missing bearer token')
  return token
}

export interface AuthContext {
  user: User
  token: string
  client: SupabaseClient
}

/** Verifies the JWT against Supabase Auth; never trusts a client-claimed user id. */
export async function requireUser(request: Request): Promise<AuthContext> {
  const token = bearerToken(request)
  const client = userClient(token)
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'Invalid or expired session')
  return { user: data.user, token, client }
}

export async function requireOrganizer(meetingId: string, userId: string): Promise<void> {
  const { data, error } = await adminClient()
    .from('meeting_sessions')
    .select('created_by')
    .eq('id', meetingId)
    .maybeSingle()

  if (error) throw new HttpError(500, error.message, error.code)
  if (!data) throw new HttpError(404, 'Meeting not found')
  if (data.created_by !== userId) throw new HttpError(403, 'Only the organizer may perform this action')
}

export async function requireMember(meetingId: string, userId: string): Promise<void> {
  const { data, error } = await adminClient()
    .from('meeting_participants')
    .select('user_id')
    .eq('meeting_id', meetingId)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw new HttpError(500, error.message, error.code)
  if (!data) throw new HttpError(403, 'Not a member of this meeting')
}
