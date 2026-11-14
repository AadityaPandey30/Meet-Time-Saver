import { allowedOrigins } from '../../../lib/origins'
import { corsHeaders } from '../../../lib/http'
import { adminClient } from '../../../lib/supabase'

export const dynamic = 'force-dynamic'

/**
 * Unauthenticated liveness probe. Reports config presence as booleans only —
 * never echoes a key or a connection string.
 */
export async function GET(request: Request) {
  return probe(request)
}

async function probe(request: Request) {
  const headers = corsHeaders(request)
  const rawUrl = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim()
  const config = {
    // A project ref alone (e.g. "abcdefghijklmnop") is a common paste error:
    // supabase-js needs the full https://<ref>.supabase.co origin.
    supabaseUrl: /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(rawUrl),
    anonKey: Boolean(process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serviceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    origins: allowedOrigins.size,
  }

  if (!config.supabaseUrl) {
    const hint = rawUrl
      ? `SUPABASE_URL must be https://<project-ref>.supabase.co, got "${rawUrl.slice(0, 40)}"`
      : 'SUPABASE_URL is not set'
    return Response.json({ ok: false, config, database: false, error: hint }, { status: 500, headers })
  }

  let database = false
  let databaseError: string | null = null
  let schema = false
  let schemaError: string | null = null

  if (config.serviceRoleKey) {
    const { error } = await adminClient().from('meeting_sessions').select('id', { head: true, count: 'exact' }).limit(1)
    database = !error
    databaseError = error?.message ?? null

    // Reachability is not the same as a migrated schema: a fresh project answers
    // both but rejects every table until the migrations run. Probe an RPC too,
    // because a missing function surfaces as PGRST202 rather than a table error.
    const { error: rpcError } = await adminClient().rpc('create_meeting', {
      p_title: 'health probe',
      p_planned_duration: 60,
    })
    schema = database && !rpcError
    schemaError = rpcError?.message ?? null
  }

  return Response.json(
    {
      ok: config.supabaseUrl && config.serviceRoleKey && database && schema,
      config,
      database,
      schema,
      error: databaseError,
    },
    { headers },
  )
}
