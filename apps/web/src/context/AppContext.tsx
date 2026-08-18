import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { BuyerRequest, ChatMessage, Conversation, CurrentUser, Listing, Offer, Seller } from '../types'
import { api, clearSessionToken, getSessionToken, setSessionToken } from '../lib/api'
import { mapBuyerRequest, mapCurrentUser, mapListing, mapMessage, mapOffer, mapSeller } from '../lib/mappers'

export interface NewListingInput {
  category: Listing['category']
  title: string
  description: string
  price: number
  negotiable: boolean
  condition: Listing['condition']
  quantity: number
  lat: number
  lng: number
  approxLocation: boolean
  durationMonths: number
  images: string[]
}

interface AppContextValue {
  ready: boolean
  authChecked: boolean
  error: string | null
  listings: Listing[]
  sellers: Seller[]
  buyerRequests: BuyerRequest[]
  currentUser: CurrentUser | null
  wishlist: string[]
  offers: Offer[]
  conversations: Conversation[]
  requestOtp: (phone: string) => Promise<{ ok: boolean; devCode?: string }>
  verifyOtp: (phone: string, code: string) => Promise<{ isNewUser: boolean }>
  completeProfile: (name: string) => Promise<void>
  logout: () => void
  toggleWishlist: (listingId: string) => void
  isWishlisted: (listingId: string) => boolean
  makeOffer: (listingId: string, amount: number, message?: string) => Promise<void>
  publishListing: (input: NewListingInput) => Promise<Listing>
  sendMessage: (conversationId: string, text: string) => Promise<void>
  appendSimulatedReply: (conversationId: string, senderId: string, text: string) => void
  markConversationRead: (conversationId: string) => void
  conversationForListing: (listingId: string) => Conversation | undefined
  ensureConversation: (listingId: string) => Promise<string>
  addBuyerRequest: (req: {
    product: string
    maxOffer: number
    radiusKm: number
    condition: 'new' | 'used' | 'either'
  }) => Promise<void>
  loadThread: (conversationId: string) => Promise<void>
  refreshListings: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [listings, setListings] = useState<Listing[]>([])
  const [sellersById, setSellersById] = useState<Record<string, Seller>>({})
  const [wishlist, setWishlist] = useState<string[]>([])
  const [offers, setOffers] = useState<Offer[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [buyerRequests, setBuyerRequests] = useState<BuyerRequest[]>([])

  const mergeSellers = useCallback((incoming: Seller[]) => {
    setSellersById((prev) => {
      const next = { ...prev }
      for (const s of incoming) next[s.id] = s
      return next
    })
  }, [])

  const refreshListings = useCallback(async () => {
    const res = await api.get<{ results: { listing: any; distanceKm: number; seller: any }[] }>(
      '/api/listings?radiusKm=25000&status=active',
    )
    setListings(res.results.map((r) => mapListing(r.listing)))
    mergeSellers(res.results.map((r) => mapSeller(r.seller)))
  }, [mergeSellers])

  const refreshConversations = useCallback(async () => {
    const res = await api.get<{
      conversations: {
        conversation: any
        listing: any
        seller: any
        lastMessage: any
        unreadCount: number
      }[]
    }>('/api/conversations')
    mergeSellers(res.conversations.map((c) => mapSeller(c.seller)))
    setConversations((prev) =>
      res.conversations.map((c) => {
        const existing = prev.find((p) => p.id === c.conversation.id)
        return {
          id: c.conversation.id,
          listingId: c.conversation.listingId,
          sellerId: c.conversation.sellerId,
          lastMessageAt: c.conversation.lastMessageAt,
          unreadCount: c.unreadCount,
          messages: existing?.messages ?? (c.lastMessage ? [mapMessage(c.lastMessage)] : []),
        }
      }),
    )
  }, [mergeSellers])

  // Loads everything the app needs and flips the app "on" — called once we know who's
  // signed in AND their profile is complete. Deliberately NOT called for a brand-new user
  // straight out of verify-otp: setting currentUser here is what makes App.tsx swap away
  // from the Login screen, and a new user still needs the name-collection step first (see
  // verifyOtp/completeProfile below) — calling this too early would skip that step.
  const activateSession = useCallback(
    async (rawUser: any) => {
      setCurrentUser(mapCurrentUser(rawUser))
      // the signed-in user is also a potential seller (spec §3 — no buyer/seller
      // split) — make sure their own listings can resolve a seller record too.
      mergeSellers([mapSeller(rawUser)])

      const [listingsRes, wishlistRes, offersRes, buyerReqRes] = await Promise.all([
        api.get<{ results: { listing: any; seller: any }[] }>(
          '/api/listings?radiusKm=25000&status=active',
        ),
        api.get<{ wishlist: { listing: any }[] }>('/api/wishlist'),
        api.get<{ offers: { offer: any }[] }>('/api/offers'),
        api.get<{ buyerRequests: any[] }>('/api/buyer-requests'),
      ])

      setListings(listingsRes.results.map((r) => mapListing(r.listing)))
      mergeSellers(listingsRes.results.map((r) => mapSeller(r.seller)))
      setWishlist(wishlistRes.wishlist.map((w) => w.listing.id))
      setOffers(offersRes.offers.map((o) => mapOffer(o.offer)))
      setBuyerRequests(buyerReqRes.buyerRequests.map(mapBuyerRequest))

      await refreshConversations()
      setAuthChecked(true)
      setReady(true)
    },
    [mergeSellers, refreshConversations],
  )

  // On launch: if a session token is already stored, validate it against the API. Valid
  // -> load straight into the app. Missing/invalid -> authChecked flips true with no
  // currentUser, and App.tsx shows the login screen (see requestOtp/verifyOtp below).
  useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      try {
        const token = getSessionToken()
        if (token) {
          try {
            const res = await api.get<{ user: any }>('/api/users/me')
            if (cancelled) return
            await activateSession(res.user)
            return
          } catch {
            clearSessionToken() // stale/invalid/expired — fall through to the login screen
          }
        }
        if (!cancelled) setAuthChecked(true)
      } catch (err) {
        console.error(err)
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Could not reach the DEALEONE API — ${err.message}`
              : 'Could not reach the DEALEONE API.',
          )
        }
      }
    }

    bootstrap()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const requestOtp = useCallback(async (phone: string) => {
    return api.post<{ ok: boolean; devCode?: string }>('/api/auth/request-otp', { phone })
  }, [])

  const verifyOtp = useCallback(
    async (phone: string, code: string) => {
      const res = await api.post<{ token: string; user: any; isNewUser: boolean }>(
        '/api/auth/verify-otp',
        { phone, code },
      )
      // The token is stored either way — a brand-new user still needs an authenticated
      // request (PATCH /api/users/me) to complete their profile in the next step.
      setSessionToken(res.token)
      if (!res.isNewUser) {
        await activateSession(res.user)
      }
      return { isNewUser: res.isNewUser }
    },
    [activateSession],
  )

  // Only reached for a brand-new user, right after verify-otp, to collect their name —
  // this is what actually finishes signing them in (see activateSession above).
  const completeProfile = useCallback(
    async (name: string) => {
      const res = await api.patch<{ user: any }>('/api/users/me', { name })
      await activateSession(res.user)
    },
    [activateSession],
  )

  const logout = useCallback(() => {
    clearSessionToken()
    setCurrentUser(null)
    setListings([])
    setSellersById({})
    setWishlist([])
    setOffers([])
    setConversations([])
    setBuyerRequests([])
    setReady(false)
    setAuthChecked(true)
  }, [])

  const toggleWishlist = useCallback((listingId: string) => {
    setWishlist((prev) =>
      prev.includes(listingId) ? prev.filter((id) => id !== listingId) : [...prev, listingId],
    )
    api.post<{ wishlisted: boolean }>('/api/wishlist/toggle', { listingId }).catch((err) => {
      console.error('wishlist toggle failed', err)
      // revert on failure
      setWishlist((prev) =>
        prev.includes(listingId) ? prev.filter((id) => id !== listingId) : [...prev, listingId],
      )
    })
  }, [])

  const isWishlisted = useCallback((listingId: string) => wishlist.includes(listingId), [wishlist])

  const makeOffer = useCallback(
    async (listingId: string, amount: number, message?: string) => {
      const res = await api.post<{ offer: any; conversationId: string }>('/api/offers', {
        listingId,
        amount,
        message,
      })
      setOffers((prev) => [mapOffer(res.offer), ...prev])
      await refreshConversations()
    },
    [refreshConversations],
  )

  const publishListing = useCallback(async (input: NewListingInput) => {
    const res = await api.post<{ listing: any }>('/api/listings', input)
    const listing = mapListing(res.listing)
    setListings((prev) => [listing, ...prev])
    return listing
  }, [])

  const ensureConversation = useCallback(async (listingId: string) => {
    const res = await api.post<{ conversation: any }>('/api/conversations/ensure', { listingId })
    setConversations((prev) => {
      if (prev.find((c) => c.id === res.conversation.id)) return prev
      return [
        {
          id: res.conversation.id,
          listingId: res.conversation.listingId,
          sellerId: res.conversation.sellerId,
          lastMessageAt: res.conversation.lastMessageAt,
          unreadCount: 0,
          messages: [],
        },
        ...prev,
      ]
    })
    return res.conversation.id as string
  }, [])

  const sendMessage = useCallback(async (conversationId: string, text: string) => {
    const res = await api.post<{ message: any }>(`/api/conversations/${conversationId}/messages`, {
      text,
    })
    const msg = mapMessage(res.message)
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? { ...c, messages: [...c.messages, msg], lastMessageAt: msg.createdAt }
          : c,
      ),
    )
  }, [])

  // Local-only simulated seller reply for demo liveliness — not persisted to the API,
  // since we don't have real seller-side sessions to send it as. See ChatThread.tsx.
  const appendSimulatedReply = useCallback((conversationId: string, senderId: string, text: string) => {
    const msg: ChatMessage = {
      id: `local-${Date.now()}`,
      conversationId,
      senderId,
      type: 'text',
      text,
      createdAt: new Date().toISOString(),
      read: true,
    }
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? { ...c, messages: [...c.messages, msg], lastMessageAt: msg.createdAt }
          : c,
      ),
    )
  }, [])

  const markConversationRead = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
    )
    api.patch(`/api/conversations/${conversationId}/read`).catch((err) => {
      console.error('mark read failed', err)
    })
  }, [])

  const conversationForListing = useCallback(
    (listingId: string) => conversations.find((c) => c.listingId === listingId),
    [conversations],
  )

  const loadThread = useCallback(async (conversationId: string) => {
    const res = await api.get<{ messages: any[]; seller: any }>(
      `/api/conversations/${conversationId}`,
    )
    mergeSellers([mapSeller(res.seller)])
    const msgs = res.messages.map(mapMessage)
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, messages: msgs } : c)),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addBuyerRequest = useCallback(
    async (req: { product: string; maxOffer: number; radiusKm: number; condition: 'new' | 'used' | 'either' }) => {
      const res = await api.post<{ buyerRequest: any }>('/api/buyer-requests', req)
      setBuyerRequests((prev) => [mapBuyerRequest(res.buyerRequest), ...prev])
    },
    [],
  )

  const sellers = useMemo(() => Object.values(sellersById), [sellersById])

  const value: AppContextValue = {
    ready,
    authChecked,
    error,
    listings,
    sellers,
    buyerRequests,
    currentUser,
    wishlist,
    offers,
    conversations,
    requestOtp,
    verifyOtp,
    completeProfile,
    logout,
    toggleWishlist,
    isWishlisted,
    makeOffer,
    publishListing,
    sendMessage,
    appendSimulatedReply,
    markConversationRead,
    conversationForListing,
    ensureConversation,
    addBuyerRequest,
    loadThread,
    refreshListings,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
