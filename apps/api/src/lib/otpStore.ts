// In-memory one-time-code store for the phone login flow. Deliberately not a DB table —
// OTPs are short-lived by nature (5 min) and losing them on a server restart is harmless
// (the user just requests a new one). Swap for Redis if the API ever runs multiple
// instances, since this Map is per-process.

interface OtpEntry {
  code: string
  expiresAt: number
}

const OTP_TTL_MS = 5 * 60 * 1000
const store = new Map<string, OtpEntry>()

export function issueOtp(phone: string): string {
  const code = String(Math.floor(1000 + Math.random() * 9000)) // 4-digit
  store.set(phone, { code, expiresAt: Date.now() + OTP_TTL_MS })
  return code
}

export function verifyOtp(phone: string, code: string): boolean {
  const entry = store.get(phone)
  if (!entry) return false
  if (Date.now() > entry.expiresAt) {
    store.delete(phone)
    return false
  }
  const ok = entry.code === code
  if (ok) store.delete(phone) // one-time use
  return ok
}
