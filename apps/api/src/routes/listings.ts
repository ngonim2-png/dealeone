import { Router } from 'express'
import { and, asc, desc, eq, gte, inArray, lte, or, ilike, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/client'
import { listings, users } from '../db/schema'
import { distanceKmExpr, presentListing } from '../lib/geo'
import { requireAuth } from '../lib/auth'

export const listingsRouter = Router()

const DEFAULT_LAT = 8.4657 // Lumley, Freetown — used if the client doesn't send a location
const DEFAULT_LNG = -13.2983

const querySchema = z.object({
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  radiusKm: z.coerce.number().optional(),
  categories: z.string().optional(), // comma-separated
  condition: z.string().optional(), // comma-separated
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  sellerType: z.enum(['any', 'individual', 'business', 'verified']).optional(),
  q: z.string().optional(),
  sort: z
    .enum(['closest', 'best_deal', 'recommended', 'sponsored', 'newest', 'price_asc', 'price_desc'])
    .optional(),
  sellerId: z.string().optional(),
  status: z.string().optional(), // comma-separated, defaults to "active"
})

listingsRouter.get('/', async (req, res) => {
  const parsed = querySchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const q = parsed.data
  const lat = q.lat ?? DEFAULT_LAT
  const lng = q.lng ?? DEFAULT_LNG
  const radiusKm = q.radiusKm ?? 25000 // effectively "anywhere" if omitted
  const dist = distanceKmExpr(lat, lng)

  const statusList = (q.status ?? 'active').split(',').filter(Boolean)

  const conditions = [inArray(listings.status, statusList as any), lte(dist, radiusKm)]

  if (q.categories) {
    const cats = q.categories.split(',').filter(Boolean)
    if (cats.length) conditions.push(inArray(listings.category, cats as any))
  }
  if (q.condition) {
    const conds = q.condition.split(',').filter(Boolean)
    if (conds.length) conditions.push(inArray(listings.condition, conds as any))
  }
  if (q.minPrice != null) conditions.push(gte(listings.price, q.minPrice))
  if (q.maxPrice != null) conditions.push(lte(listings.price, q.maxPrice))
  if (q.sellerId) conditions.push(eq(listings.sellerId, q.sellerId))
  if (q.q) {
    conditions.push(
      or(ilike(listings.title, `%${q.q}%`), ilike(listings.description, `%${q.q}%`))!,
    )
  }
  if (q.sellerType === 'business') conditions.push(eq(users.isBusiness, true))
  if (q.sellerType === 'individual') conditions.push(eq(users.isBusiness, false))
  if (q.sellerType === 'verified') conditions.push(gte(users.verificationLevel, 3))

  let orderBy
  switch (q.sort) {
    case 'price_asc':
      orderBy = asc(listings.price)
      break
    case 'price_desc':
      orderBy = desc(listings.price)
      break
    case 'newest':
      orderBy = desc(listings.createdAt)
      break
    case 'closest':
    default:
      orderBy = asc(dist)
  }

  const rows = await db
    .select({
      listing: listings,
      distanceKm: dist,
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
    .from(listings)
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(and(...conditions))
    .orderBy(orderBy)
    .limit(200)

  let results = rows.map((r) => ({ ...r, listing: presentListing(r.listing, req.userId) }))

  if (q.sort === 'sponsored') {
    results = [...results].sort(
      (a, b) => Number(b.listing.sponsored) - Number(a.listing.sponsored) || a.distanceKm - b.distanceKm,
    )
  } else if (q.sort === 'best_deal') {
    results = [...results].sort((a, b) => {
      const da = a.listing.dealOriginalPrice ? a.listing.dealOriginalPrice - a.listing.price : 0
      const db_ = b.listing.dealOriginalPrice ? b.listing.dealOriginalPrice - b.listing.price : 0
      return db_ - da || a.distanceKm - b.distanceKm
    })
  } else if (q.sort === 'recommended') {
    results = [...results].sort((a, b) => {
      const scoreA = (a.listing.sponsored ? 2 : 0) + a.seller.rating - a.distanceKm * 0.3
      const scoreB = (b.listing.sponsored ? 2 : 0) + b.seller.rating - b.distanceKm * 0.3
      return scoreB - scoreA
    })
  }

  res.json({ results, count: results.length })
})

listingsRouter.get('/:id', async (req, res) => {
  const [row] = await db
    .select({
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
    .from(listings)
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(eq(listings.id, req.params.id))
    .limit(1)

  if (!row) {
    res.status(404).json({ error: 'Listing not found' })
    return
  }

  const lat = Number(req.query.lat) || DEFAULT_LAT
  const lng = Number(req.query.lng) || DEFAULT_LNG
  const dist = distanceKmExpr(lat, lng)
  const [{ distanceKm }] = await db
    .select({ distanceKm: dist })
    .from(listings)
    .where(eq(listings.id, req.params.id))
    .limit(1)

  const similarRows = await db
    .select({ listing: listings, distanceKm: dist })
    .from(listings)
    .where(
      and(
        eq(listings.category, row.listing.category),
        eq(listings.status, 'active'),
        sql`${listings.id} != ${req.params.id}`,
      ),
    )
    .orderBy(asc(dist))
    .limit(4)

  const similar = similarRows.map((r) => ({ ...r, listing: presentListing(r.listing, req.userId) }))

  res.json({
    ...row,
    listing: presentListing(row.listing, req.userId),
    distanceKm,
    similar,
  })
})

const createListingSchema = z.object({
  category: z.enum([
    'electronics', 'cars', 'property', 'food', 'groceries', 'fashion',
    'services', 'furniture', 'agriculture', 'computers', 'shops',
  ]),
  title: z.string().min(1),
  description: z.string().default(''),
  price: z.number().int().nonnegative(),
  negotiable: z.boolean().default(true),
  condition: z.enum(['new', 'used', 'refurbished']),
  quantity: z.number().int().positive().default(1),
  lat: z.number(),
  lng: z.number(),
  approxLocation: z.boolean().default(true),
  durationMonths: z.number().int().positive().max(12).default(3),
  images: z.array(z.string()).default([]),
})

// spec §17-19: sell flow ends in a paid, live listing with an expiry set by duration.
listingsRouter.post('/', requireAuth, async (req, res) => {
  const parsed = createListingSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const d = parsed.data
  const expiresAt = new Date(Date.now() + d.durationMonths * 30 * 86400000)

  const [created] = await db
    .insert(listings)
    .values({
      sellerId: req.userId!,
      category: d.category,
      title: d.title,
      description: d.description,
      price: d.price,
      negotiable: d.negotiable,
      condition: d.condition,
      quantity: d.quantity,
      lat: d.lat,
      lng: d.lng,
      approxLocation: d.approxLocation,
      status: 'active', // MVP: fee payment happens client-side/mock, listing goes live immediately
      type: 'standard',
      images: d.images,
      expiresAt,
    })
    .returning()

  res.status(201).json({ listing: created })
})

listingsRouter.patch('/:id/status', requireAuth, async (req, res) => {
  const schema = z.object({
    status: z.enum(['draft', 'pending_payment', 'active', 'reserved', 'sold', 'expired', 'removed']),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }
  const [existing] = await db.select().from(listings).where(eq(listings.id, req.params.id)).limit(1)
  if (!existing || existing.sellerId !== req.userId) {
    res.status(404).json({ error: 'Listing not found' })
    return
  }
  const [updated] = await db
    .update(listings)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(listings.id, req.params.id))
    .returning()
  res.json({ listing: updated })
})
