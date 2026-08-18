import { Router } from 'express'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client'
import { conversations, listings, messages, offers } from '../db/schema'
import { requireAuth } from '../lib/auth'
import { ensureConversation } from '../lib/conversations'
import { presentListing } from '../lib/geo'

export const offersRouter = Router()

// spec §13 — buyer submits an offer; seller can accept/reject/counter (accept/reject/
// counter endpoints can be added once there's a seller-facing UI to drive them).
offersRouter.get('/', requireAuth, async (req, res) => {
  const rows = await db
    .select({ offer: offers, listing: listings })
    .from(offers)
    .innerJoin(listings, eq(offers.listingId, listings.id))
    .where(eq(offers.buyerId, req.userId!))
    .orderBy(desc(offers.createdAt))
  res.json({ offers: rows.map((r) => ({ ...r, listing: presentListing(r.listing, req.userId) })) })
})

const createOfferSchema = z.object({
  listingId: z.string(),
  amount: z.number().int().nonnegative(),
  message: z.string().optional(),
})

offersRouter.post('/', requireAuth, async (req, res) => {
  const parsed = createOfferSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const { listingId, amount, message } = parsed.data

  const [listing] = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1)
  if (!listing) {
    res.status(404).json({ error: 'Listing not found' })
    return
  }

  const [offer] = await db
    .insert(offers)
    .values({ listingId, buyerId: req.userId!, amount, message })
    .returning()

  const convo = await ensureConversation(req.userId!, listingId)
  await db.insert(messages).values({
    conversationId: convo.id,
    senderId: req.userId!,
    type: 'offer',
    text: message ?? '',
    amount,
  })
  await db
    .update(conversations)
    .set({ lastMessageAt: new Date() })
    .where(eq(conversations.id, convo.id))

  res.status(201).json({ offer, conversationId: convo.id })
})
