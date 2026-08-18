import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client'
import { users } from '../db/schema'
import { issueOtp, verifyOtp } from '../lib/otpStore'
import { signSession } from '../lib/jwt'

export const authRouter = Router()

// Real phone-OTP flow — spec §45/§30 (Level 1: Phone Verified). Codes are real (random,
// per-phone, 5-minute expiry, one-time use — see lib/otpStore.ts) and verification is
// enforced. There's still no SMS provider wired up, so the code is returned directly in
// the request-otp response instead of being texted — swap that one line for a real
// provider (Twilio, Africa's Talking, etc.) and this flow needs no other changes.

const requestSchema = z.object({ phone: z.string().min(6) })

authRouter.post('/request-otp', async (req, res) => {
  const parsed = requestSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const code = issueOtp(parsed.data.phone)
  console.log(`[otp] ${parsed.data.phone} -> ${code} (would be sent by SMS in production)`)
  res.json({ ok: true, devCode: code })
})

const verifySchema = z.object({
  phone: z.string().min(6),
  code: z.string().min(4).max(4),
})

authRouter.post('/verify-otp', async (req, res) => {
  const parsed = verifySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const { phone, code } = parsed.data

  if (!verifyOtp(phone, code)) {
    res.status(401).json({ error: 'That code is incorrect or has expired.' })
    return
  }

  let [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1)
  let isNewUser = false
  if (!user) {
    isNewUser = true
    ;[user] = await db
      .insert(users)
      .values({
        phone,
        name: 'New User',
        location: 'Freetown',
        verificationLevel: 1, // phone verified, per spec §30 Level 1
      })
      .returning()
  }

  const token = signSession(user.id)
  res.json({ token, user, isNewUser })
})
