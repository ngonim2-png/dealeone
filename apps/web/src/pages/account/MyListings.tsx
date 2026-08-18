import { useEffect, useState } from 'react'
import { ListChecks } from 'lucide-react'
import BackHeader from '../../components/BackHeader'
import ListingCard from '../../components/ListingCard'
import EmptyState from '../../components/EmptyState'
import { useApp } from '../../context/AppContext'
import type { Listing, ListingStatus } from '../../types'
import { api } from '../../lib/api'
import { mapListing } from '../../lib/mappers'

const TABS: { id: ListingStatus | 'all'; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'sold', label: 'Sold' },
  { id: 'expired', label: 'Expired' },
  { id: 'draft', label: 'Drafts' },
]

const ALL_STATUSES = 'draft,pending_payment,active,reserved,sold,expired,removed'

export default function MyListings() {
  const { currentUser } = useApp()
  const [tab, setTab] = useState<ListingStatus | 'all'>('active')
  const [mine, setMine] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!currentUser) return
    let cancelled = false
    setLoading(true)
    api
      .get<{ results: { listing: any; seller: any }[] }>(
        `/api/listings?sellerId=${currentUser.id}&status=${ALL_STATUSES}&radiusKm=25000`,
      )
      .then((res) => {
        if (cancelled) return
        setMine(res.results.map((r) => mapListing(r.listing)))
      })
      .catch((err) => console.error('failed to load my listings', err))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [currentUser])

  const filtered = mine.filter((l) => l.status === tab)

  return (
    <div className="flex min-h-screen flex-col">
      <BackHeader title="My Listings" />
      <div className="flex gap-2 px-4 pb-3 pt-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as ListingStatus)}
            className={`tap-flash rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
              tab === t.id ? 'glow-accent-ring border-accent bg-accent/15 text-accent' : 'border-border text-muted'
            }`}
          >
            {t.label} ({mine.filter((l) => l.status === t.id).length})
          </button>
        ))}
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-6">
        {!loading && filtered.length === 0 && (
          <EmptyState
            icon={ListChecks}
            title={mine.length === 0 ? 'You have not listed anything yet' : `No ${tab} listings`}
            hint={mine.length === 0 ? 'Tap Sell to publish your first listing.' : undefined}
          />
        )}
        {filtered.map((l) => (
          <ListingCard key={l.id} listing={l} />
        ))}
      </div>
    </div>
  )
}
