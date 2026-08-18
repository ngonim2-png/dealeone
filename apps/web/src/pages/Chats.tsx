import { BadgeCheck, MessageCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import EmptyState from '../components/EmptyState'
import { useApp } from '../context/AppContext'
import { CATEGORY_META } from '../types'
import { formatPrice, timeAgo } from '../lib/format'

export default function Chats() {
  const navigate = useNavigate()
  const { conversations, listings, sellers } = useApp()

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <div className="px-4 pb-2 pt-1">
        <h1 className="text-base font-semibold text-ink">Messages</h1>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {conversations.length === 0 && (
          <EmptyState
            icon={MessageCircle}
            title="No conversations yet"
            hint="Message a seller from a listing to start one."
          />
        )}
        <div className="space-y-1">
          {conversations
            .filter((c) => c.messages.length > 0)
            .map((c) => {
              const listing = listings.find((l) => l.id === c.listingId)
              const seller = sellers.find((s) => s.id === c.sellerId)
              const last = c.messages[c.messages.length - 1]
              if (!listing || !seller || !last) return null
              return (
                <button
                  key={c.id}
                  onClick={() => navigate(`/chats/${c.id}`)}
                  className="tap-flash flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition-colors hover:bg-surface active:bg-surface"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xl">
                    {seller.avatar}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <div className="flex min-w-0 items-center gap-1">
                        <p className="truncate text-sm font-medium text-ink">{seller.name}</p>
                        {seller.verificationLevel >= 3 && (
                          <BadgeCheck size={12} className="shrink-0 text-good" />
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] text-muted">{timeAgo(c.lastMessageAt)}</span>
                    </div>
                    <p className="truncate text-xs text-accent">
                      {CATEGORY_META[listing.category].emoji} {listing.title} · {formatPrice(listing.price)}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {last.type === 'offer'
                        ? `Offer: ${formatPrice(last.amount ?? 0)}`
                        : last.type === 'counter_offer'
                        ? `Countered: ${formatPrice(last.amount ?? 0)}`
                        : last.text}
                    </p>
                  </div>
                  {c.unreadCount > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-bg shadow-[0_0_8px_rgba(245,166,35,0.7)]">
                      {c.unreadCount}
                    </span>
                  )}
                </button>
              )
            })}
        </div>
      </div>

      <BottomNav />
    </div>
  )
}
