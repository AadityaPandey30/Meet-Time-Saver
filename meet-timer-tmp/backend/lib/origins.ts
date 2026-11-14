const raw = process.env.ALLOWED_ORIGINS ?? ''

/**
 * The Chrome extension origin is stable once the extension ID is fixed (unpacked
 * builds get a new ID per machine, so add that one explicitly).
 */
export const allowedOrigins = new Set(
  raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
)

export function resolveOrigin(request: Request): string | null {
  const origin = request.headers.get('origin')
  if (origin && allowedOrigins.has(origin)) return origin
  return null
}
