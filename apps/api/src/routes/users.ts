import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client'
import { listings, users } from '../db/schema'
import { requireAuth } from '../lib/auth'

export const usersRouter = Router()

usersRouter.get('/me', requireAuth, async (req, res) => {
  const [u] = await db.select().from(users).where(eq(users.id, req.userId!)).limit(1)
  if (!u) {
    res.status(404).json({ error: 'User not found' })
    return
  }
  res.json({ user: u })
})

// Used right after a first-time OTP verification to collect the new user's name — the
// account is created immediately on verify (so it has an id/session), then completed here.
const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    location: z.string().trim().min(1).max(120).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'No fields to update.' })

usersRouter.patch('/me', requireAuth, async (req, res) => {
  const parsed = updateMeSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const [updated] = await db
    .update(users)
    .set(parsed.data)
    .where(eq(users.id, req.userId!))
    .returning()
  res.json({ user: updated })
})

usersRouter.get('/:id', async (req, res) => {
  const [u] = await db.select().from(users).where(eq(users.id, req.params.id)).limit(1)
  if (!u) {
    res.status(404).json({ error: 'User not found' })
    return
  }
  const sellerListings = await db
    .select({ id: listings.id })
    .from(listings)
    .where(eq(listings.sellerId, u.id))
  res.json({ user: u, listingsCount: sellerListings.length })
})
