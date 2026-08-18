import { useEffect, useMemo, useRef, useState } from 'react'
import { Search as SearchIcon, SlidersHorizontal, BadgeCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import MapView from '../components/MapView'
import FilterSheet from '../components/FilterSheet'
import { useApp } from '../context/AppContext'
import { CATEGORY_META, type Category } from '../types'
import { applyFilters } from '../lib/filters'
import { DEFAULT_FILTERS } from '../lib/filters'
import { nextRadius, RADIUS_STEPS } from '../lib/geo'
import { formatDistance, formatPrice } from '../lib/format'

const CATEGORIES = Object.keys(CATEGORY_META) as Category[]

export default function Explore() {
  const navigate = useNavigate()
  const { listings, sellers } = useApp()
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const carouselRef = useRef<HTMLDivElement>(null)

  const sellerVerified = (id: string) => sellers.find((s) => s.id === id)?.verificationLevel ?? 0
  const sellerIsBusiness = (id: string) => sellers.find((s) => s.id === id)?.isBusiness ?? false

  const results = useMemo(
    () =>
      applyFilters(listings, filters, sellerVerified, sellerIsBusiness).sort(
        (a, b) => a.distance - b.distance,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [listings, filters],
  )

  useEffect(() => {
    if (results.length && !results.find((r) => r.listing.id === selectedId)) {
      setSelectedId(results[0].listing.id)
    }
    if (!results.length) setSelectedId(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results])

  const toggleCategory = (c: Category) => {
    setFilters((f) => ({
      ...f,
      categories: f.categories.includes(c)
        ? f.categories.filter((x) => x !== c)
        : [...f.categories, c],
    }))
  }

  const expandRadius = () => {
    const next = nextRadius(filters.radiusKm)
    if (next) setFilters((f) => ({ ...f, radiusKm: next }))
  }

  const selectFromMap = (id: string) => {
    setSelectedId(id)
    const idx = results.findIndex((r) => r.listing.id === id)
    const el = carouselRef.current?.children[idx] as HTMLElement | undefined
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }

  const onCarouselScroll = () => {
    const el = carouselRef.current
    if (!el) return
    const idx = Math.round(el.scrollLeft / el.clientWidth)
    const item = results[idx]
    if (item) setSelectedId(item.listing.id)
  }

  const submitSearch = () => {
    navigate('/search')
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <div className="px-4 pb-2">
        <button
          onClick={submitSearch}
          className="tap-flash flex w-full items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-left text-sm text-muted transition-transform active:scale-[0.98]"
        >
          <SearchIcon size={16} />
          What are you looking for?
        </button>
      </div>

      <div className="no-scrollbar scroll-fade-x flex gap-2 overflow-x-auto px-4 pb-2">
        {CATEGORIES.map((c) => {
          const active = filters.categories.includes(c)
          return (
            <button
              key={c}
              onClick={() => toggleCategory(c)}
              className={`tap-flash flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition-all active:scale-95 ${
                active ? 'glow-accent-ring border-accent bg-accent/15 text-accent' : 'border-border text-muted'
              }`}
            >
              <span>{CATEGORY_META[c].emoji}</span>
              {CATEGORY_META[c].label}
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-2 px-4 pb-3">
        <div className="no-scrollbar scroll-fade-x flex flex-1 items-center gap-2 overflow-x-auto">
          {RADIUS_STEPS.map((r) => (
            <button
              key={r}
              onClick={() => setFilters((f) => ({ ...f, radiusKm: r }))}
              className={`tap-flash shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                filters.radiusKm === r
                  ? 'border-accent bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_2px_10px_-2px_rgba(245,166,35,0.5)]'
                  : 'border-border text-muted'
              }`}
            >
              {r} km
            </button>
          ))}
          <button
            onClick={() => setFilters((f) => ({ ...f, radiusKm: 999 }))}
            className={`tap-flash shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
              filters.radiusKm === 999
                ? 'border-accent bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_2px_10px_-2px_rgba(245,166,35,0.5)]'
                : 'border-border text-muted'
            }`}
          >
            Anywhere
          </button>
        </div>
        <button
          onClick={() => setSheetOpen(true)}
          className="icon-btn h-8 w-8 shrink-0 border border-border text-muted"
          aria-label="More filters"
        >
          <SlidersHorizontal size={14} />
        </button>
      </div>

      <div className="relative flex-1 min-h-[320px]">
        <MapView
          listings={results.map((r) => r.listing)}
          radiusKm={filters.radiusKm === 999 ? 25 : filters.radiusKm}
          selectedId={selectedId}
          onSelect={selectFromMap}
        />

        {results.length === 0 && (
          <div className="pointer-events-none absolute inset-x-4 top-4 z-[400] rounded-2xl border border-border bg-surface/95 p-4 text-center text-sm shadow-lg backdrop-blur">
            <p className="text-ink">No matching products within {filters.radiusKm} km.</p>
            {nextRadius(filters.radiusKm) ? (
              <button
                onClick={expandRadius}
                className="btn-primary pointer-events-auto mt-2 px-4 py-1.5 text-xs"
              >
                Expand search to {nextRadius(filters.radiusKm)} km
              </button>
            ) : (
              <p className="mt-1 text-xs text-muted">Try a different category or clear filters.</p>
            )}
          </div>
        )}
      </div>

      {results.length > 0 && (
        <div className="border-t border-border bg-surface pb-1 pt-2">
          <p className="px-4 pb-2 text-xs text-muted">
            {results.length} listing{results.length !== 1 ? 's' : ''} within{' '}
            {filters.radiusKm === 999 ? 'anywhere' : `${filters.radiusKm} km`} — swipe
          </p>
          <div
            ref={carouselRef}
            onScroll={onCarouselScroll}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3"
          >
            {results.map(({ listing, distance }) => {
              const seller = sellers.find((s) => s.id === listing.sellerId)
              return (
                <button
                  key={listing.id}
                  onClick={() => navigate(`/listing/${listing.id}`)}
                  className="card-elevated card-interactive flex w-[calc(100%-24px)] shrink-0 snap-center items-center gap-3 rounded-2xl border border-border bg-surface-2 p-3 text-left"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-bg text-2xl">
                    {listing.images[0] ?? CATEGORY_META[listing.category].emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{listing.title}</p>
                    <p className="text-sm font-semibold text-accent">
                      {listing.price > 0 ? formatPrice(listing.price) : 'Visit store'}
                    </p>
                    <div className="flex items-center gap-1 text-[11px] text-muted">
                      <span>{formatDistance(distance)} away</span>
                      <span>·</span>
                      <span className="text-good">Available</span>
                      {seller && seller.verificationLevel >= 3 && (
                        <BadgeCheck size={11} className="text-good" />
                      )}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <BottomNav />
      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onChange={setFilters}
      />
    </div>
  )
}
