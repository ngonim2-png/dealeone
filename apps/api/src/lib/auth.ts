import type { NextFunction, Request, Response } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/client'
import { users } from '../db/schema'
import { verifySession } from './jwt'

// Real session auth: the frontend completes the phone-OTP flow (routes/auth.ts), gets a
// signed JWT back, and sends it as `Authorization: Bearer <token>` on every request. This
// replaces the earlier MVP stand-in that trusted a plain `x-user-id` header from the client.

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string
    }
  }
}

export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null
  if (token) {
    const userId = verifySession(token)
    if (userId) {
      const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
      if (u) req.userId = u.id
    }
  }
  next()
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.userId) {
    res.status(401).json({ error: 'Sign in required.' })
    return
  }
  next()
}
