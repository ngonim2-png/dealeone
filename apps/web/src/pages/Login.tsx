import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { ApiError } from '../lib/api'
import logoMark from '../assets/logo-mark.png'

type Step = 'phone' | 'otp' | 'name'

/** Real phone-OTP login/registration. Replaces the old auto-signed-in-as-one-demo-user
 * bootstrap — see AppContext's requestOtp/verifyOtp/completeProfile for the API side.
 * There's still no SMS provider wired up, so the code the API issues is shown directly
 * in this screen instead of arriving by text (see the devCode banner below). */
export default function Login() {
  const { requestOtp, verifyOtp, completeProfile } = useApp()
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const friendlyError = (err: unknown, fallback: string) => {
    if (err instanceof ApiError) {
      try {
        const parsed = JSON.parse(err.message)
        if (typeof parsed === 'string') return parsed
      } catch {
        // not JSON — fall through
      }
    }
    return fallback
  }

  const sendCode = async () => {
    const trimmed = phone.trim()
    if (!trimmed) return
    setLoading(true)
    setError(null)
    try {
      const res = await requestOtp(trimmed)
      setDevCode(res.devCode ?? null)
      setCode('')
      setStep('otp')
    } catch (err) {
      setError(friendlyError(err, 'Could not send a code. Check the number and try again.'))
    } finally {
      setLoading(false)
    }
  }

  const confirmCode = async () => {
    if (code.trim().length < 4) return
    setLoading(true)
    setError(null)
    try {
      const { isNewUser } = await verifyOtp(phone.trim(), code.trim())
      if (isNewUser) setStep('name')
      // else: AppContext's currentUser + ready flip on, and App.tsx swaps straight to
      // the main routes — nothing else to do here.
    } catch (err) {
      setError(friendlyError(err, 'That code is incorrect or has expired.'))
    } finally {
      setLoading(false)
    }
  }

  const finishProfile = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    setLoading(true)
    setError(null)
    try {
      await completeProfile(trimmed)
      // App.tsx swaps to the main routes once this resolves — currentUser now has a name.
    } catch (err) {
      setError(friendlyError(err, 'Could not save your name — try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="mb-10 flex flex-col items-center">
        <div className="relative mb-3 flex h-20 w-20 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-accent/15 blur-2xl" />
          <img
            src={logoMark}
            alt="DEALEONE"
            className="logo-glow-pulse relative h-16 w-16 drop-shadow-[0_0_18px_rgba(245,166,35,0.4)]"
          />
        </div>
        <p className="text-2xl font-bold tracking-wide text-accent">DEALEONE</p>
        <p className="mt-1 text-sm text-muted">Find it. Near you.</p>
      </div>

      <div className="w-full max-w-xs">
        {step === 'phone' && (
          <>
            <h1 className="mb-1 text-left text-base font-semibold text-ink">What's your number?</h1>
            <p className="mb-4 text-left text-xs text-muted">
              We'll send a one-time code to sign you in — no password to remember.
            </p>
            <input
              type="tel"
              inputMode="tel"
              autoFocus
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendCode()}
              placeholder="+232 76 000001"
              className="w-full rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
            />
            {error && <p className="mt-2 text-left text-xs text-bad">{error}</p>}
            <button
              onClick={sendCode}
              disabled={loading || !phone.trim()}
              className="btn-primary mt-4 w-full text-sm"
            >
              {loading && <Loader2 size={15} className="animate-spin" />}
              {loading ? 'Sending…' : 'Send code'}
            </button>
          </>
        )}

        {step === 'otp' && (
          <>
            <h1 className="mb-1 text-left text-base font-semibold text-ink">Enter the code</h1>
            <p className="mb-4 text-left text-xs text-muted">Sent to {phone.trim()}.</p>
            {devCode && (
              <p className="glow-accent-ring card-elevated mb-4 rounded-xl border border-accent/30 bg-accent/10 p-3 text-left text-xs text-accent">
                No SMS provider is connected yet, so here's your code directly:{' '}
                <span className="font-semibold">{devCode}</span>
              </p>
            )}
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
              onKeyDown={(e) => e.key === 'Enter' && confirmCode()}
              placeholder="0000"
              className="w-full rounded-xl border border-border bg-surface-2 px-4 py-3 text-center text-lg tracking-[0.5em] text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
            />
            {error && <p className="mt-2 text-left text-xs text-bad">{error}</p>}
            <button
              onClick={confirmCode}
              disabled={loading || code.trim().length < 4}
              className="btn-primary mt-4 w-full text-sm"
            >
              {loading && <Loader2 size={15} className="animate-spin" />}
              {loading ? 'Verifying…' : 'Verify & continue'}
            </button>
            <button
              onClick={() => {
                setStep('phone')
                setCode('')
                setDevCode(null)
                setError(null)
              }}
              className="tap-flash mt-3 w-full rounded-lg py-2 text-xs text-muted transition-colors hover:text-ink"
            >
              Use a different number
            </button>
          </>
        )}

        {step === 'name' && (
          <>
            <h1 className="mb-1 text-left text-base font-semibold text-ink">
              What should sellers call you?
            </h1>
            <p className="mb-4 text-left text-xs text-muted">
              This is shown on your listings and in messages.
            </p>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && finishProfile()}
              placeholder="Your name"
              className="w-full rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
            />
            {error && <p className="mt-2 text-left text-xs text-bad">{error}</p>}
            <button
              onClick={finishProfile}
              disabled={loading || !name.trim()}
              className="btn-primary mt-4 w-full text-sm"
            >
              {loading && <Loader2 size={15} className="animate-spin" />}
              {loading ? 'Saving…' : 'Continue'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
