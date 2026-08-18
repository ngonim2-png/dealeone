import { useEffect, useMemo, useState } from 'react'
import { Search as SearchIcon, Sparkles, SlidersHorizontal } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import FilterSheet from '../components/FilterSheet'
import ListingCard from '../components/ListingCard'
import { useApp } from '../context/AppContext'
import { CATEGORY_META, type Category } from '../types'
import { applyFilters, rank, type RankMode } from '../lib/filters'
import { DEFAULT_FILTERS } from '../lib/filters'
import { parseQuery } from '../lib/aiParse'

const CATEGORIES = Object.keys(CATEGORY_META) as Category[]

const RANK_MODES: { id: RankMode; label: string }[] = [
  { id: 'closest', label: 'Closest' },
  { id: 'best_deal', label: 'Best Deal' },
  { id: 'recommended', label: 'Recommended' },
  { id: 'sponsored', label: 'Sponsored' },
  { id: 'newest', label: 'Newest' },
  { id: 'price_asc', label: 'Price: Low → High' },
  { id: 'price_desc', label: 'Price: High → Low' },
]

export default function Search() {
  const [params] = useSearchParams()
  const { listings, sellers } = useApp()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [mode, setMode] = useState<'search' | 'ai'>('search')
  const [activeCategory, setActiveCategory] = useState<Category | 'all'>('all')
  const [rankMode, setRankMode] = useState<RankMode>('closest')
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, radiusKm: 999 })
  const [sheetOpen, setSheetOpen] = useState(false)
  const [aiSummary, setAiSummary] = useState<string[] | null>(null)

  const sellerVerified = (id: string) => sellers.find((s) => s.id === id)?.verificationLevel ?? 0
  const sellerIsBusiness = (id: string) => sellers.find((s) => s.id === id)?.isBusiness ?? false
  const sellerRating = (id: string) => sellers.find((s) => s.id === id)?.rating ?? 4

  useEffect(() => {
    if (params.get('q')) setQuery(params.get('q')!)
  }, [params])

  const effectiveFilters = useMemo(() => {
    let f = { ...filters }
    if (activeCategory !== 'all') f.categories = [activeCategory]
    else f.categories = []

    if (mode === 'ai' && query.trim()) {
      const parsed = parseQuery(query)
      const summary: string[] = []
      if (parsed.category) {
        f.categories = [parsed.category]
        summary.push(`Category: ${CATEGORY_META[parsed.category].label}`)
      }
      if (parsed.maxPrice) {
        f.maxPrice = parsed.maxPrice
        summary.push(`Max price: NLe ${parsed.maxPrice.toLocaleString()}`)
      }
      if (parsed.minPrice) {
        f.minPrice = parsed.minPrice
        summary.push(`Min price: NLe ${parsed.minPrice.toLocaleString()}`)
      }
      if (parsed.condition) {
        f.condition = [parsed.condition]
        summary.push(`Condition: ${parsed.condition}`)
      }
      if (parsed.radiusKm) {
        f.radiusKm = parsed.radiusKm
        summary.push(`Radius: ${parsed.radiusKm} km`)
      }
      setAiSummary(summary.length ? summary : ['No specific filters detected — showing broad matches'])
    } else {
      setAiSummary(null)
    }
    return f
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, activeCategory, mode, query])

  const textFiltered = useMemo(() => {
    const base = applyFilters(listings, effectiveFilters, sellerVerified, sellerIsBusiness)
    if (mode === 'search' && query.trim()) {
      const q = query.toLowerCase()
      return base.filter(
        ({ listing }) =>
          listing.title.toLowerCase().includes(q) ||
          listing.description.toLowerCase().includes(q) ||
          listing.category.includes(q),
      )
    }
    if (mode === 'ai' && query.trim()) {
      const parsed = parseQuery(query)
      if (parsed.keywords.length) {
        const filteredByKw = base.filter(({ listing }) =>
          parsed.keywords.some(
            (kw) => listing.title.toLowerCase().includes(kw) || listing.description.toLowerCase().includes(kw),
          ),
        )
        if (filteredByKw.length) return filteredByKw
      }
    }
    return base
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, effectiveFilters, query, mode])

  const results = useMemo(
    () => rank(textFiltered, rankMode, sellerRating),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [textFiltered, rankMode],
  )

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <div className="px-4 pb-2">
        <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 transition-all focus-within:border-accent focus-within:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]">
          {mode === 'search' ? <SearchIcon size={16} className="text-muted" /> : <Sparkles size={16} className="text-accent" />}
          <input
            autoFocus={!!params.get('q')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              mode === 'search'
                ? 'What are you looking for?'
                : 'e.g. "Find me a good used iPhone under NLe 15,000 within 5 km"'
            }
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
        </div>
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => setMode('search')}
            className={`tap-flash rounded-full px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
              mode === 'search'
                ? 'bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_2px_10px_-2px_rgba(245,166,35,0.5)]'
                : 'bg-surface-2 text-muted'
            }`}
          >
            Search
          </button>
          <button
            onClick={() => setMode('ai')}
            className={`tap-flash flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
              mode === 'ai'
                ? 'bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_2px_10px_-2px_rgba(245,166,35,0.5)]'
                : 'bg-surface-2 text-muted'
            }`}
          >
            <Sparkles size={12} /> Ask AI
          </button>
        </div>
      </div>

      {aiSummary && (
        <div className="mx-4 mb-2 rounded-xl border border-accent/30 bg-accent/10 p-2.5 text-xs text-ink">
          <p className="mb-1 flex items-center gap-1 font-medium text-accent">
            <Sparkles size={12} /> AI understood
          </p>
          <p className="text-muted">{aiSummary.join(' · ')}</p>
        </div>
      )}

      <div className="flex items-center gap-2 px-4 pb-2">
        <div className="no-scrollbar scroll-fade-x flex flex-1 items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveCategory('all')}
            className={`tap-flash shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
              activeCategory === 'all'
                ? 'border-accent bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_2px_10px_-2px_rgba(245,166,35,0.5)]'
                : 'border-border text-muted'
            }`}
          >
            All
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setActiveCategory(c)}
              className={`tap-flash flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition-all active:scale-95 ${
                activeCategory === c
                  ? 'border-accent bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_2px_10px_-2px_rgba(245,166,35,0.5)]'
                  : 'border-border text-muted'
              }`}
            >
              {CATEGORY_META[c].emoji} {CATEGORY_META[c].label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setSheetOpen(true)}
          className="icon-btn h-8 w-8 shrink-0 border border-border text-muted"
          aria-label="More filters"
        >
          <SlidersHorizontal size={14} />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 px-4 pb-2">
        <p className="shrink-0 text-xs text-muted">{results.length} results</p>
        <div className="no-scrollbar scroll-fade-x flex max-w-[70%] gap-1.5 overflow-x-auto">
          {RANK_MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setRankMode(m.id)}
              className={`tap-flash shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all active:scale-95 ${
                rankMode === m.id
                  ? 'bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_2px_8px_-2px_rgba(245,166,35,0.5)]'
                  : 'bg-surface-2 text-muted'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-4">
        {results.length === 0 && (
          <p className="pt-8 text-center text-sm text-muted">No listings match your search yet.</p>
        )}
        {results.map(({ listing }) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </div>

      <BottomNav />
      <FilterSheet open={sheetOpen} onClose={() => setSheetOpen(false)} filters={filters} onChange={setFilters} />
    </div>
  )
}
