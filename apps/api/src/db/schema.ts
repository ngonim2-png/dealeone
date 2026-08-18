// DEALEONE — Drizzle schema, mirrors spec §43 (DATA STRUCTURE).
// Plain lat/lng double columns + a haversine expression in raw SQL for radius queries
// (see src/lib/geo.ts) rather than PostGIS, so this runs on any stock Postgres —
// including Render's managed Postgres — with no extensions required.

import {
  pgTable,
  pgEnum,
  text,
  doublePrecision,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core'
import { createId } from './cuid'

export const categoryEnum = pgEnum('category', [
  'electronics',
  'cars',
  'property',
  'food',
  'groceries',
  'fashion',
  'services',
  'furniture',
  'agriculture',
  'computers',
  'shops',
])

export const conditionEnum = pgEnum('condition', ['new', 'used', 'refurbished'])

export const listingStatusEnum = pgEnum('listing_status', [
  'draft',
  'pending_payment',
  'active',
  'reserved',
  'sold',
  'expired',
  'removed',
])

export const listingTypeEnum = pgEnum('listing_type', [
  'standard',
  'deal',
  'auction',
  'wanted',
  'service',
])

export const offerStatusEnum = pgEnum('offer_status', [
  'pending',
  'accepted',
  'rejected',
  'countered',
])

export const messageTypeEnum = pgEnum('message_type', [
  'text',
  'offer',
  'counter_offer',
  'system',
])

export const buyerRequestConditionEnum = pgEnum('buyer_request_condition', [
  'new',
  'used',
  'either',
])

export const buyerRequestStatusEnum = pgEnum('buyer_request_status', [
  'open',
  'matched',
  'expired',
])

export const users = pgTable('users', {
  id: text('id').primaryKey().$defaultFn(createId),
  phone: text('phone').notNull().unique(),
  name: text('name').notNull(),
  avatarEmoji: text('avatar_emoji').notNull().default('🙂'),
  location: text('location').notNull(),
  isBusiness: boolean('is_business').notNull().default(false),
  businessName: text('business_name'),
  verificationLevel: integer('verification_level').notNull().default(0),
  rating: doublePrecision('rating').notNull().default(0),
  ratingCount: integer('rating_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const listings = pgTable(
  'listings',
  {
    id: text('id').primaryKey().$defaultFn(createId),
    sellerId: text('seller_id')
      .notNull()
      .references(() => users.id),
    category: categoryEnum('category').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    price: integer('price').notNull(),
    negotiable: boolean('negotiable').notNull().default(true),
    condition: conditionEnum('condition').notNull(),
    quantity: integer('quantity').notNull().default(1),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    // spec: seller-controlled privacy toggle from the Sell flow's "Location" step. true
    // (default) = buyers who aren't the seller see a fuzzed pin/area and no exact street
    // address; false = buyers see the real street. The seller (and any owner viewing their
    // own listing) always sees the exact coordinates regardless of this flag — the fuzzing
    // happens in the API response layer (see routes/listings.ts's presentListing), never in
    // storage, so the real location is never lost.
    approxLocation: boolean('approx_location').notNull().default(true),
    status: listingStatusEnum('status').notNull().default('active'),
    type: listingTypeEnum('type').notNull().default('standard'),
    sponsored: boolean('sponsored').notNull().default(false),
    featured: boolean('featured').notNull().default(false),
    images: text('images').array().notNull().default([]),
    dealOriginalPrice: integer('deal_original_price'),
    dealValidUntil: timestamp('deal_valid_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('listings_category_idx').on(t.category),
    index('listings_status_idx').on(t.status),
    index('listings_lat_lng_idx').on(t.lat, t.lng),
  ],
)

export const offers = pgTable(
  'offers',
  {
    id: text('id').primaryKey().$defaultFn(createId),
    listingId: text('listing_id')
      .notNull()
      .references(() => listings.id),
    buyerId: text('buyer_id')
      .notNull()
      .references(() => users.id),
    amount: integer('amount').notNull(),
    message: text('message'),
    status: offerStatusEnum('status').notNull().default('pending'),
    counterAmount: integer('counter_amount'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('offers_listing_idx').on(t.listingId), index('offers_buyer_idx').on(t.buyerId)],
)

export const conversations = pgTable(
  'conversations',
  {
    id: text('id').primaryKey().$defaultFn(createId),
    listingId: text('listing_id')
      .notNull()
      .references(() => listings.id),
    buyerId: text('buyer_id')
      .notNull()
      .references(() => users.id),
    sellerId: text('seller_id')
      .notNull()
      .references(() => users.id),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('conversations_listing_buyer_idx').on(t.listingId, t.buyerId)],
)

export const messages = pgTable(
  'messages',
  {
    id: text('id').primaryKey().$defaultFn(createId),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id),
    senderId: text('sender_id')
      .notNull()
      .references(() => users.id),
    type: messageTypeEnum('type').notNull().default('text'),
    text: text('text').notNull().default(''),
    amount: integer('amount'),
    read: boolean('read').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('messages_conversation_idx').on(t.conversationId)],
)

export const wishlistEntries = pgTable(
  'wishlist_entries',
  {
    id: text('id').primaryKey().$defaultFn(createId),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    listingId: text('listing_id')
      .notNull()
      .references(() => listings.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('wishlist_user_listing_idx').on(t.userId, t.listingId)],
)

export const buyerRequests = pgTable('buyer_requests', {
  id: text('id').primaryKey().$defaultFn(createId),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  product: text('product').notNull(),
  maxOffer: integer('max_offer').notNull(),
  radiusKm: integer('radius_km').notNull(),
  condition: buyerRequestConditionEnum('condition').notNull().default('either'),
  status: buyerRequestStatusEnum('status').notNull().default('open'),
  responses: integer('responses').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})
