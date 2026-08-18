import { Router } from 'express'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client'
import { buyerRequests } from '../db/schema'
import { requireAuth } from '../lib/auth'

export const buyerRequestsRouter = Router()

// spec §14 — reverse marketplace: buyer posts what they want, matching sellers get
// notified. The seller-side "you have a match" notification isn't wired up yet.
buyerRequestsRouter.get('/', requireAuth, async (req, res) => {
  const rows = await db
    .select()
    .from(buyerRequests)
    .where(eq(buyerRequests.userId, req.userId!))
    .orderBy(desc(buyerRequests.createdAt))
  res.json({ buyerRequests: rows })
})

const createSchema = z.object({
  product: z.string().min(1),
  maxOffer: z.number().int().nonnegative(),
  radiusKm: z.number().int().positive(),
  condition: z.enum(['new', 'used', 'either']),
  expiresInDays: z.number().int().positive().default(30),
})

buyerRequestsRouter.post('/', requireAuth, async (req, res) => {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const d = parsed.data
  const [created] = await db
    .insert(buyerRequests)
    .values({
      userId: req.userId!,
      product: d.product,
      maxOffer: d.maxOffer,
      radiusKm: d.radiusKm,
      condition: d.condition,
      expiresAt: new Date(Date.now() + d.expiresInDays * 86400000),
    })
    .returning()
  res.status(201).json({ buyerRequest: created })
})
