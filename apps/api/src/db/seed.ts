import 'dotenv/config'
import { db, pool } from './client'
import { buyerRequests, conversations, listings, messages, offers, users, wishlistEntries } from './schema'

// Same Freetown-area demo dataset the frontend prototype used, now seeded into real
// Postgres rows with real foreign keys instead of hard-coded string ids.

const BASE_LAT = 8.4657
const BASE_LNG = -13.2983

function at(dLatKm: number, dLngKm: number) {
  return {
    lat: BASE_LAT + dLatKm / 111,
    lng: BASE_LNG + dLngKm / (111 * Math.cos((BASE_LAT * Math.PI) / 180)),
  }
}

const now = Date.now()
const daysAgo = (n: number) => new Date(now - n * 86400000)
const daysFromNow = (n: number) => new Date(now + n * 86400000)
const minsAgo = (n: number) => new Date(now - n * 60000)

async function main() {
  console.log('Seeding…')

  // wipe in FK-safe order (dev convenience — do NOT run against a prod DB with real data)
  await db.delete(messages)
  await db.delete(offers)
  await db.delete(wishlistEntries)
  await db.delete(conversations)
  await db.delete(buyerRequests)
  await db.delete(listings)
  await db.delete(users)

  const [me] = await db
    .insert(users)
    .values({
      id: 'me',
      phone: '+232-76-000001',
      name: 'Ngoni M.',
      avatarEmoji: '🙂',
      location: 'Lumley',
      isBusiness: false,
      verificationLevel: 2,
      rating: 4.6,
      ratingCount: 4,
    })
    .returning()

  const sellerSeeds = [
    { id: 'abc-electronics', phone: '+232-76-100001', name: 'ABC Electronics', avatarEmoji: '📱', location: 'Lumley', isBusiness: true, verificationLevel: 4, rating: 4.7, ratingCount: 212 },
    { id: 'john-kamara', phone: '+232-76-100002', name: 'John Kamara', avatarEmoji: '🚗', location: 'Wilberforce', isBusiness: false, verificationLevel: 2, rating: 4.3, ratingCount: 18 },
    { id: 'xyz-furniture', phone: '+232-76-100003', name: 'XYZ Furniture', avatarEmoji: '🪑', location: 'Congo Cross', isBusiness: true, verificationLevel: 3, rating: 4.5, ratingCount: 76 },
    { id: 'fatmatas-kitchen', phone: '+232-76-100004', name: "Fatmata's Kitchen", avatarEmoji: '🍔', location: 'Lumley Beach Rd', isBusiness: true, verificationLevel: 4, rating: 4.9, ratingCount: 340 },
    { id: 'freetown-motors', phone: '+232-76-100005', name: 'Freetown Motors', avatarEmoji: '🚙', location: 'Kissy', isBusiness: true, verificationLevel: 3, rating: 4.2, ratingCount: 54 },
    { id: 'aminata-fashion', phone: '+232-76-100006', name: 'Aminata B.', avatarEmoji: '👗', location: 'Kenema St', isBusiness: false, verificationLevel: 1, rating: 4.8, ratingCount: 9 },
    { id: 'green-farm', phone: '+232-76-100007', name: 'Green Farm Co-op', avatarEmoji: '🌾', location: 'Waterloo', isBusiness: true, verificationLevel: 3, rating: 4.6, ratingCount: 41 },
    { id: 'techfix', phone: '+232-76-100008', name: 'TechFix Mobile Mechanic', avatarEmoji: '🔧', location: 'Brookfields', isBusiness: false, verificationLevel: 2, rating: 4.4, ratingCount: 27 },
    { id: 'star-pharmacy', phone: '+232-76-100009', name: 'Star Pharmacy', avatarEmoji: '💊', location: 'Congo Cross', isBusiness: true, verificationLevel: 4, rating: 4.7, ratingCount: 98 },
    { id: 'bintu', phone: '+232-76-100010', name: 'Bintu K.', avatarEmoji: '💻', location: 'Hill Station', isBusiness: false, verificationLevel: 2, rating: 4.5, ratingCount: 11 },
  ]
  await db.insert(users).values(sellerSeeds)

  const listingSeeds = [
    { id: 'l1', sellerId: 'abc-electronics', category: 'electronics', title: 'iPhone 15 Pro 256GB', price: 17500, negotiable: true, condition: 'used', quantity: 1, description: 'Excellent condition, battery health 96%. Screen protector fitted from new, S-Pen included. Box and charger included.', ...at(0.7, 0.3), status: 'active', type: 'standard', createdAt: daysAgo(3), expiresAt: daysFromNow(87), sponsored: true, featured: true, images: ['📱'] },
    { id: 'l2', sellerId: 'fatmatas-kitchen', category: 'food', title: 'Chicken & Chips — Flash Deal', price: 100, negotiable: false, condition: 'new', quantity: 40, description: 'Freshly made chicken & chips, flash deal today only. Ready in 15 minutes, dine-in or takeaway.', ...at(-0.3, 0.4), status: 'active', type: 'deal', createdAt: daysAgo(0), expiresAt: daysFromNow(1), sponsored: false, featured: true, images: ['🍔'], dealOriginalPrice: 140, dealValidUntil: daysFromNow(0.3) },
    { id: 'l3', sellerId: 'green-farm', category: 'groceries', title: 'Bag of Rice 50kg', price: 1350, negotiable: true, condition: 'new', quantity: 25, description: 'Locally grown rice, 50kg bag. Bulk discounts available for 5+ bags.', ...at(1.0, -0.3), status: 'active', type: 'standard', createdAt: daysAgo(5), expiresAt: daysFromNow(85), sponsored: false, featured: false, images: ['🛒'] },
    { id: 'l4', sellerId: 'techfix', category: 'services', title: 'Mobile Mechanic — Available Now', price: 250, negotiable: true, condition: 'new', quantity: 1, description: 'Call-out mechanic for engine diagnostics, brakes, batteries. Freetown & surrounding areas.', ...at(1.3, 0.5), status: 'active', type: 'service', createdAt: daysAgo(1), expiresAt: daysFromNow(89), sponsored: false, featured: false, images: ['🔧'] },
    { id: 'l5', sellerId: 'freetown-motors', category: 'cars', title: 'Toyota Corolla 2014', price: 98000, negotiable: true, condition: 'used', quantity: 1, description: 'Clean title, automatic, well maintained. Recent service, new tyres. Serious buyers only.', ...at(-2.4, 0.9), status: 'active', type: 'standard', createdAt: daysAgo(9), expiresAt: daysFromNow(81), sponsored: false, featured: false, images: ['🚗'] },
    { id: 'l6', sellerId: 'abc-electronics', category: 'electronics', title: 'Samsung Galaxy S24 Ultra', price: 14500, negotiable: true, condition: 'used', quantity: 1, description: '256GB, titanium grey. Minor wear on frame, screen flawless.', ...at(1.7, -0.4), status: 'active', type: 'standard', createdAt: daysAgo(2), expiresAt: daysFromNow(88), sponsored: false, featured: false, images: ['📱'] },
    { id: 'l7', sellerId: 'xyz-furniture', category: 'furniture', title: '3-Seater Sofa Set', price: 6800, negotiable: true, condition: 'new', quantity: 4, description: 'Fabric sofa set, 3+1+1. Delivery available within 10 km.', ...at(-2.9, -1.0), status: 'active', type: 'standard', createdAt: daysAgo(14), expiresAt: daysFromNow(76), sponsored: true, featured: false, images: ['🪑'] },
    { id: 'l8', sellerId: 'bintu', category: 'computers', title: 'HP EliteBook i5 8GB', price: 7900, negotiable: true, condition: 'refurbished', quantity: 1, description: 'i5 8th gen, 8GB RAM, 256GB SSD. Refurbished, 3-month warranty.', ...at(2.0, -0.7), status: 'active', type: 'standard', createdAt: daysAgo(6), expiresAt: daysFromNow(84), sponsored: false, featured: false, images: ['💻'] },
    { id: 'l9', sellerId: 'aminata-fashion', category: 'fashion', title: 'Ankara Two-Piece Set', price: 950, negotiable: true, condition: 'new', quantity: 1, description: 'Handmade Ankara two-piece, size M. One of a kind print.', ...at(0.8, -0.3), status: 'reserved', type: 'standard', createdAt: daysAgo(4), expiresAt: daysFromNow(86), sponsored: false, featured: false, images: ['👗'] },
    { id: 'l10', sellerId: 'green-farm', category: 'agriculture', title: 'Cassava Farm Produce (per bushel)', price: 420, negotiable: true, condition: 'new', quantity: 60, description: 'Fresh cassava, harvested weekly. Farm pickup or delivery.', ...at(-4.2, 1.6), status: 'active', type: 'standard', createdAt: daysAgo(2), expiresAt: daysFromNow(88), sponsored: false, featured: false, images: ['🌾'] },
    { id: 'l11', sellerId: 'star-pharmacy', category: 'shops', title: 'Star Pharmacy — Congo Cross', price: 0, negotiable: false, condition: 'new', quantity: 1, description: 'Full-service pharmacy. Prescriptions, first aid, baby care, delivery.', ...at(1.4, -1.1), status: 'active', type: 'standard', createdAt: daysAgo(60), expiresAt: daysFromNow(300), sponsored: false, featured: false, images: ['💊'] },
    { id: 'l12', sellerId: 'freetown-motors', category: 'property', title: '2-Bedroom Flat — Hill Station', price: 3500, negotiable: true, condition: 'new', quantity: 1, description: 'Furnished 2-bed flat, monthly rent, water & security included.', ...at(3.2, 2.1), status: 'active', type: 'standard', createdAt: daysAgo(11), expiresAt: daysFromNow(79), sponsored: false, featured: false, images: ['🏠'] },
    { id: 'l13', sellerId: 'abc-electronics', category: 'electronics', title: 'iPhone 14 Pro 128GB', price: 13200, negotiable: true, condition: 'used', quantity: 1, description: 'Good condition, minor scuffs on frame. Battery health 89%.', ...at(-1.1, -2.2), status: 'active', type: 'standard', createdAt: daysAgo(8), expiresAt: daysFromNow(82), sponsored: false, featured: false, images: ['📱'] },
    { id: 'l14', sellerId: 'xyz-furniture', category: 'furniture', title: 'Dining Table Set (6 chairs)', price: 5200, negotiable: true, condition: 'new', quantity: 2, description: 'Solid wood dining table with 6 chairs. Local delivery available.', ...at(4.6, -3.0), status: 'active', type: 'standard', createdAt: daysAgo(20), expiresAt: daysFromNow(70), sponsored: false, featured: false, images: ['🪑'] },
    { id: 'l15', sellerId: 'john-kamara', category: 'cars', title: 'Honda CR-V 2016', price: 145000, negotiable: true, condition: 'used', quantity: 1, description: 'Well maintained SUV, low mileage, full service history available.', ...at(-6.5, 4.0), status: 'active', type: 'standard', createdAt: daysAgo(15), expiresAt: daysFromNow(75), sponsored: false, featured: false, images: ['🚙'] },
    { id: 'l16', sellerId: 'aminata-fashion', category: 'fashion', title: "Men's Leather Sandals (Handmade)", price: 380, negotiable: true, condition: 'new', quantity: 8, description: 'Handmade leather sandals, sizes 40-45 available.', ...at(8.0, -6.5), status: 'active', type: 'standard', createdAt: daysAgo(3), expiresAt: daysFromNow(87), sponsored: false, featured: false, images: ['👟'] },
    { id: 'l17', sellerId: 'bintu', category: 'electronics', title: 'iPhone 15 Pro Max — SOLD', price: 19500, negotiable: false, condition: 'used', quantity: 1, description: 'No longer available — sold to a buyer via DEALEONE.', ...at(1.2, 0.6), status: 'sold', type: 'standard', createdAt: daysAgo(25), expiresAt: daysAgo(1), sponsored: false, featured: false, images: ['📱'] },
    { id: 'l18', sellerId: 'green-farm', category: 'groceries', title: 'Fresh Vegetable Basket', price: 280, negotiable: false, condition: 'new', quantity: 15, description: 'Mixed seasonal vegetables, farm-fresh weekly basket.', ...at(-0.6, -0.8), status: 'draft', type: 'standard', createdAt: daysAgo(0), expiresAt: daysFromNow(90), sponsored: false, featured: false, images: ['🥬'] },
  ] as const

  await db.insert(listings).values(listingSeeds as any)

  // conversations + messages (buyer is always "me" in this seed data)
  async function seedThread(
    convoId: string,
    listingId: string,
    sellerId: string,
    lastMessageAt: Date,
    msgs: { from: 'me' | 'them'; text: string; minsAgo: number; type?: 'counter_offer'; amount?: number }[],
  ) {
    await db.insert(conversations).values({
      id: convoId,
      listingId,
      buyerId: 'me',
      sellerId,
      lastMessageAt,
    })
    await db.insert(messages).values(
      msgs.map((m, i) => ({
        id: `${convoId}-m${i}`,
        conversationId: convoId,
        senderId: m.from === 'me' ? 'me' : sellerId,
        type: m.type ?? ('text' as const),
        text: m.text,
        amount: m.amount,
        createdAt: minsAgo(m.minsAgo),
        read: true,
      })),
    )
  }

  await seedThread('c1', 'l1', 'abc-electronics', daysAgo(0), [
    { from: 'me', text: 'Hi, is the iPhone 15 Pro still available?', minsAgo: 40 },
    { from: 'them', text: 'Yes, still available. You can come today.', minsAgo: 38 },
    { from: 'them', text: 'We are open until 7pm.', minsAgo: 37 },
  ])
  await seedThread('c2', 'l5', 'freetown-motors', daysAgo(0.04), [
    { from: 'me', text: 'Would you accept NLe 95,000 for the Corolla?', minsAgo: 90 },
    { from: 'them', text: 'Can you accept NLe 95,000?', minsAgo: 60, type: 'counter_offer', amount: 96000 },
  ])
  await seedThread('c3', 'l7', 'xyz-furniture', daysAgo(1), [
    { from: 'me', text: 'Do you deliver to Goderich?', minsAgo: 1500 },
    { from: 'them', text: 'Delivery available within 10 km.', minsAgo: 1440 },
  ])
  await seedThread('c4', 'l4', 'techfix', daysAgo(2), [
    { from: 'me', text: 'My car battery is dead, can you come to Lumley now?', minsAgo: 2900 },
    { from: 'them', text: 'On my way, 20 minutes.', minsAgo: 2880 },
    { from: 'me', text: 'Thank you, fixed. Great service!', minsAgo: 2820 },
  ])

  await db.insert(buyerRequests).values([
    { id: 'r1', userId: 'me', product: 'Samsung S24 Ultra', maxOffer: 15000, radiusKm: 10, condition: 'either', status: 'matched', responses: 3, expiresAt: daysFromNow(21) },
    { id: 'r2', userId: 'me', product: 'Generator (5kVA or more)', maxOffer: 22000, radiusKm: 25, condition: 'used', status: 'open', responses: 0, expiresAt: daysFromNow(14) },
  ])

  console.log(`Seeded: 1 buyer + ${sellerSeeds.length} sellers, ${listingSeeds.length} listings, 4 conversations, 2 buyer requests.`)
  console.log('Current user id for testing:', me.id)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await pool.end()
  })
