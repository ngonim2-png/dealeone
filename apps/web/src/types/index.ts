// Core DEALEONE data model — mirrors spec §43 (DATA STRUCTURE)

export type Category =
  | 'electronics'
  | 'cars'
  | 'property'
  | 'food'
  | 'groceries'
  | 'fashion'
  | 'services'
  | 'furniture'
  | 'agriculture'
  | 'computers'
  | 'shops'

export const CATEGORY_META: Record<
  Category,
  { label: string; emoji: string }
> = {
  electronics: { label: 'Electronics', emoji: '📱' },
  cars: { label: 'Cars', emoji: '🚗' },
  property: { label: 'Property', emoji: '🏠' },
  food: { label: 'Food', emoji: '🍔' },
  groceries: { label: 'Groceries', emoji: '🛒' },
  fashion: { label: 'Fashion', emoji: '👗' },
  services: { label: 'Services', emoji: '🔧' },
  furniture: { label: 'Furniture', emoji: '🪑' },
  agriculture: { label: 'Agriculture', emoji: '🌾' },
  computers: { label: 'Computers', emoji: '💻' },
  shops: { label: 'Shops', emoji: '🏪' },
}

export type Condition = 'new' | 'used' | 'refurbished'
export type ListingType = 'standard' | 'deal' | 'auction' | 'wanted' | 'service'
export type ListingStatus =
  | 'draft'
  | 'pending_payment'
  | 'active'
  | 'reserved'
  | 'sold'
  | 'expired'
  | 'removed'

export type VerificationLevel = 0 | 1 | 2 | 3 | 4
export const VERIFICATION_LABELS: Record<VerificationLevel, string> = {
  0: 'Unverified',
  1: 'Phone Verified',
  2: 'Identity Verified',
  3: 'Verified Seller',
  4: 'Verified Business',
}

export interface Seller {
  id: string
  name: string
  isBusiness: boolean
  avatar: string // emoji or initials fallback
  location: string
  verificationLevel: VerificationLevel
  rating: number
  ratingCount: number
}

export interface Listing {
  id: string
  sellerId: string
  category: Category
  title: string
  price: number
  negotiable: boolean
  condition: Condition
  quantity: number
  description: string
  lat: number
  lng: number
  // Seller-controlled privacy toggle (Sell flow's Location step). true = buyers who aren't
  // the seller get a fuzzed pin/area from the API and no exact street address; the server
  // (apps/api/src/lib/geo.ts's presentListing) is what actually enforces this — this field
  // is just along for the ride so the frontend knows which map/address treatment to show.
  approxLocation: boolean
  status: ListingStatus
  type: ListingType
  createdAt: string
  expiresAt: string
  sponsored: boolean
  featured: boolean
  images: string[] // emoji placeholders standing in for photos
  dealOriginalPrice?: number
  dealValidUntil?: string
}

export interface Offer {
  id: string
  listingId: string
  buyerId: string
  amount: number
  message?: string
  status: 'pending' | 'accepted' | 'rejected' | 'countered'
  counterAmount?: number
  createdAt: string
}

export type MessageType = 'text' | 'offer' | 'counter_offer' | 'system'

export interface ChatMessage {
  id: string
  conversationId: string
  senderId: string // 'me' or sellerId
  type: MessageType
  text: string
  amount?: number
  createdAt: string
  read: boolean
}

export interface Conversation {
  id: string
  listingId: string
  sellerId: string
  lastMessageAt: string
  unreadCount: number
  messages: ChatMessage[]
}

export interface WishlistEntry {
  listingId: string
  savedAt: string
  alert?: string
}

export interface BuyerRequest {
  id: string
  product: string
  maxOffer: number
  radiusKm: number
  condition: 'new' | 'used' | 'either'
  expiresAt: string
  status: 'open' | 'matched' | 'expired'
  responses: number
}

export interface CurrentUser {
  id: string
  name: string
  initials: string
  location: string
  isBuyerAndSeller: boolean
  verificationLevel: VerificationLevel
  rating: number
}
