import { useNavigate } from 'react-router-dom'
import { Tags } from 'lucide-react'
import BackHeader from '../../components/BackHeader'
import EmptyState from '../../components/EmptyState'
import { useApp } from '../../context/AppContext'
import { formatPrice, timeAgo } from '../../lib/format'

const STATUS_STYLE: Record<string, string> = {
  pending: 'text-accent bg-accent/10 border-accent/30',
  accepted: 'text-good bg-good/10 border-good/30',
  rejected: 'text-bad bg-bad/10 border-bad/30',
  countered: 'text-accent bg-accent/10 border-accent/30',
}

export default function MyOffers() {
  const navigate = useNavigate()
  const { offers, listings } = useApp()

  return (
    <div className="flex min-h-screen flex-col">
      <BackHeader title="My Offers" />
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
        {offers.length === 0 && (
          <EmptyState
            icon={Tags}
            title="You have not sent any offers yet"
            hint="Open a listing and tap Make Offer."
          />
        )}
        {offers.map((o) => {
          const listing = listings.find((l) => l.id === o.listingId)
          if (!listing) return null
          return (
            <button
              key={o.id}
              onClick={() => navigate(`/listing/${listing.id}`)}
              className="card-elevated card-interactive flex w-full items-center justify-between rounded-xl border border-border bg-surface p-3 text-left"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{listing.title}</p>
                <p className="text-xs text-muted">
                  Listed {formatPrice(listing.price)} · {timeAgo(o.createdAt)} ago
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-ink">{formatPrice(o.amount)}</p>
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 text-[10px] capitalize ${STATUS_STYLE[o.status]}`}
                >
                  {o.status}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
