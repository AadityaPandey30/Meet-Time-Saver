import { useState } from 'react'
import { sendEmailOtp, signInWithPassword, signUpWithPassword, verifyEmailOtp } from '../backend/auth'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'

type Mode = 'password' | 'signup' | 'otp'

interface AuthPanelProps {
  onSignedIn: () => void
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'password', label: 'Sign in' },
  { id: 'signup', label: 'Create account' },
  { id: 'otp', label: 'Email code' },
]

/**
 * Auth lives inside the sidebar because the extension cannot receive a magic
 * link redirect. Password is the default; the OTP mode exists for accounts that
 * were created without one.
 */
export function AuthPanel({ onSignedIn }: AuthPanelProps) {
  const [mode, setMode] = useState<Mode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === 'password') {
        await signInWithPassword(email, password)
        onSignedIn()
      } else if (mode === 'signup') {
        const { needsConfirmation } = await signUpWithPassword(email, password)
        if (needsConfirmation) {
          setNotice('Account created. Confirm the email, then sign in.')
          setMode('password')
        } else {
          onSignedIn()
        }
      } else if (!otpSent) {
        await sendEmailOtp(email)
        setOtpSent(true)
        setNotice('Code sent. Check your email.')
      } else {
        await verifyEmailOtp(email, token)
        onSignedIn()
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  // Show why the primary button is inert instead of leaving it silently greyed.
  const missingEmail = !email.includes('@')
  const missingPassword = mode !== 'otp' && password.length < 6
  const canSubmit =
    !busy && !missingEmail && (mode === 'otp' ? otpSent || email.length > 0 : !missingPassword)

  return (
    <div className="mt-root flex min-h-screen items-center justify-center bg-surface-sunken p-6">
      <div className="w-full max-w-sm">
        <p className="mb-1 text-sm font-semibold text-ink">MeetTime</p>
        <p className="mb-3 text-xs text-ink-muted">Sign in to run or join a meeting.</p>

        <Card>
          <nav className="mb-3 flex gap-1" aria-label="Auth mode">
            {MODES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setMode(entry.id)
                  setError(null)
                  setNotice(null)
                }}
                aria-current={mode === entry.id}
                className={[
                  'flex-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors',
                  mode === entry.id
                    ? 'bg-brand-500 text-white'
                    : 'bg-surface-sunken text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {entry.label}
              </button>
            ))}
          </nav>

          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault()
              void submit()
            }}
          >
            <label className="block">
              <span className="mb-0.5 block text-[11px] text-ink-faint">Email</span>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500"
              />
            </label>

            {mode !== 'otp' && (
              <label className="block">
                <span className="mb-0.5 block text-[11px] text-ink-faint">Password (min 6 characters)</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink outline-none focus:border-brand-500"
                />
              </label>
            )}

            {mode === 'otp' && otpSent && (
              <label className="block">
                <span className="mb-0.5 block text-[11px] text-ink-faint">6-digit code</span>
                <input
                  inputMode="numeric"
                  required
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs tracking-widest text-ink outline-none focus:border-brand-500"
                />
              </label>
            )}

            {error && (
              <p className="rounded-lg border border-urgent-500/40 bg-urgent-50 px-2 py-1.5 text-[11px] text-urgent-700">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-lg border border-line bg-surface-sunken px-2 py-1.5 text-[11px] text-ink-muted">
                {notice}
              </p>
            )}

            {!busy && (missingEmail || missingPassword) && (
              <p className="text-[11px] text-ink-faint">
                {missingEmail
                  ? 'Enter an email address containing @.'
                  : 'Password must be at least 6 characters.'}
              </p>
            )}

            <Button type="submit" variant="primary" className="w-full" disabled={!canSubmit}>
              {busy
                ? 'Working'
                : mode === 'password'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Create account'
                    : otpSent
                      ? 'Verify code'
                      : 'Send code'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
