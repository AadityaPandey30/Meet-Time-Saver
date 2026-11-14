import { getSupabase } from './supabaseClient'

export interface AuthResult {
  userId: string
  email: string
}

/**
 * Email magic-link flow without a redirect page.
 *
 * Supabase's default link opens a browser tab, which an extension cannot
 * receive. The MVP therefore uses the 6-digit email OTP (verifyOtp), which
 * needs no callback URL at all.
 */
export async function sendEmailOtp(email: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  })
  if (error) throw new Error(error.message)
}

export async function verifyEmailOtp(email: string, token: string): Promise<AuthResult> {
  const { data, error } = await getSupabase().auth.verifyOtp({ email, token, type: 'email' })
  if (error) throw new Error(error.message)
  if (!data.user) throw new Error('Verification failed')
  return { userId: data.user.id, email: data.user.email ?? email }
}

/**
 * Password sign-in. Chosen as the primary path over the magic link because an
 * extension cannot receive a redirect, and it needs no inbox round-trip — which
 * also makes it scriptable for testing.
 */
export async function signInWithPassword(email: string, password: string): Promise<AuthResult> {
  const { data, error } = await getSupabase().auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message)
  return { userId: data.user.id, email: data.user.email ?? email }
}

export async function signUpWithPassword(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await getSupabase().auth.signUp({ email, password })
  if (error) throw new Error(error.message)
  // With confirmations enabled, Supabase returns a user but no session.
  return { needsConfirmation: !data.session }
}

export async function currentUser(): Promise<AuthResult | null> {
  const { data } = await getSupabase().auth.getSession()
  const user = data.session?.user
  return user ? { userId: user.id, email: user.email ?? '' } : null
}

export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut()
}
