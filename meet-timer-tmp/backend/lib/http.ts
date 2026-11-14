import { NextResponse } from 'next/server'
import { resolveOrigin } from './origins'
import { HttpError } from './supabase'

export const ALLOWED_METHODS = 'GET,POST,PATCH,DELETE,OPTIONS'

export function corsHeaders(request: Request): Record<string, string> {
  const origin = resolveOrigin(request)
  if (!origin) return { Vary: 'Origin' }
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': ALLOWED_METHODS,
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  }
}

export function preflight(request: Request): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) })
}

export function json(request: Request, body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: corsHeaders(request) })
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'Request body must be valid JSON')
  }
}

export function fail(request: Request, error: unknown): NextResponse {
  if (error instanceof HttpError) {
    return json(request, { error: error.message, code: error.code }, error.status)
  }
  console.error('[meettime] unhandled route error', error)
  return json(request, { error: 'Internal error' }, 500)
}
