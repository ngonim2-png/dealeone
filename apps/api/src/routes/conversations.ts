import { Router } from 'express'
import { and, asc, desc, eq, ne, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client'
import { conversations, listings, messages, users } from '../db/schema'
import { requireAuth } from '../lib/auth'
import { ensureConversation } from '../lib/conversations'
import { presentListing } from '../lib/geo'

export const conversationsRouter = Router()

// spec §15-16 — one thread per (buyer, listing), keeps product context attached so a
// buyer talking to the same seller about two items doesn't get them mixed up.
conversationsRouter.get('/', requireAuth, async (req, res) => {
  const rows = await db
    .select({
      conversation: conversations,
      listing: listings,
      seller: {
        id: users.id,
        name: users.name,
        avatarEmoji: users.avatarEmoji,
        isBusiness: users.isBusiness,
        verificationLevel: users.verificationLevel,
        rating: users.rating,
        ratingCount: users.ratingCount,
        location: users.location,
      },
    })
    .from(conversations)
    .innerJoin(listings, eq(conversations.listingId, listings.id))
    .innerJoin(users, eq(conversations.sellerId, users.id))
    .where(eq(conversations.buyerId, req.userId!))
    .orderBy(desc(conversations.lastMessageAt))

  const withLastMessageAndUnread = await Promise.all(
    rows.map(async (r) => {
      const [last] = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, r.conversation.id))
        .orderBy(desc(messages.createdAt))
        .limit(1)
      const [{ unread }] = await db
        .select({ unread: sql<number>`count(*)::int` })
        .from(messages)
        .where(
          and(
            eq(messages.conversationId, r.conversation.id),
            eq(messages.read, false),
            ne(messages.senderId, req.userId!),
          ),
        )
      return { ...r, listing: presentListing(r.listing, req.userId), lastMessage: last ?? null, unreadCount: unread }
    }),
  )

  res.json({ conversations: withLastMessageAndUnread })
})

// get-or-create a conversation for the current user + a listing (spec: "Message Seller")
const ensureSchema = z.object({ listingId: z.string() })
conversationsRouter.post('/ensure', requireAuth, async (req, res) => {
  const parsed = ensureSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  try {
    const convo = await ensureConversation(req.userId!, parsed.data.listingId)
    res.json({ conversation: convo })
  } catch {
    res.status(404).json({ error: 'Listing not found' })
  }
})

conversationsRouter.get('/:id', requireAuth, async (req, res) => {
  const [convo] = await db
    .select({
      conversation: conversations,
      listing: listings,
      seller: {
        id: users.id,
        name: users.name,
        avatarEmoji: users.avatarEmoji,
        isBusiness: users.isBusiness,
        verificationLevel: users.verificationLevel,
        rating: users.rating,
        ratingCount: users.ratingCount,
        location: users.location,
      },
    })
    .from(conversations)
    .innerJoin(listings, eq(conversations.listingId, listings.id))
    .innerJoin(users, eq(conversations.sellerId, users.id))
    .where(eq(conversations.id, req.params.id))
    .limit(1)

  if (!convo || (convo.conversation.buyerId !== req.userId && convo.conversation.sellerId !== req.userId)) {
    res.status(404).json({ error: 'Conversation not found' })
    return
  }

  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, req.params.id))
    .orderBy(asc(messages.createdAt))

  res.json({ ...convo, listing: presentListing(convo.listing, req.userId), messages: msgs })
})

const sendMessageSchema = z.object({ text: z.string().min(1) })
conversationsRouter.post('/:id/messages', requireAuth, async (req, res) => {
  const parsed = sendMessageSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const [convo] = await db.select().from(conversations).where(eq(conversations.id, req.params.id)).limit(1)
  if (!convo || (convo.buyerId !== req.userId && convo.sellerId !== req.userId)) {
    res.status(404).json({ error: 'Conversation not found' })
    return
  }
  const [msg] = await db
    .insert(messages)
    .values({ conversationId: convo.id, senderId: req.userId!, type: 'text', text: parsed.data.text })
    .returning()
  await db.update(conversations).set({ lastMessageAt: new Date() }).where(eq(conversations.id, convo.id))
  res.status(201).json({ message: msg })
})

conversationsRouter.patch('/:id/read', requireAuth, async (req, res) => {
  const [convo] = await db.select().from(conversations).where(eq(conversations.id, req.params.id)).limit(1)
  if (!convo || (convo.buyerId !== req.userId && convo.sellerId !== req.userId)) {
    res.status(404).json({ error: 'Conversation not found' })
    return
  }
  await db
    .update(messages)
    .set({ read: true })
    .where(and(eq(messages.conversationId, convo.id), ne(messages.senderId, req.userId!)))
  res.json({ ok: true })
})
