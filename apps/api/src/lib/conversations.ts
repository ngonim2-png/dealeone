import { and, eq } from 'drizzle-orm'
import { db } from '../db/client'
import { conversations, listings } from '../db/schema'

/** Get-or-create the single conversation between a buyer and a listing's seller.
 * Mirrors the frontend prototype's `ensureConversation` — one thread per (buyer, listing). */
export async function ensureConversation(buyerId: string, listingId: string) {
  const [existing] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.listingId, listingId), eq(conversations.buyerId, buyerId)))
    .limit(1)
  if (existing) return existing

  const [listing] = await db.select().from(listings).where(eq(listings.id, listingId)).limit(1)
  if (!listing) throw new Error('Listing not found')

  const [created] = await db
    .insert(conversations)
    .values({ listingId, buyerId, sellerId: listing.sellerId })
    .returning()
  return created
}
