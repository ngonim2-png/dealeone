import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import BackHeader from '../../components/BackHeader'
import EmptyState from '../../components/EmptyState'
import { useApp } from '../../context/AppContext'
import { formatPrice } from '../../lib/format'

export default function BuyerRequests() {
  const { buyerRequests, addBuyerRequest } = useApp()
  const [open, setOpen] = useState(false)
  const [product, setProduct] = useState('')
  const [maxOffer, setMaxOffer] = useState('')
  const [radiusKm, setRadiusKm] = useState(10)
  const [condition, setCondition] = useState<'new' | 'used' | 'either'>('either')

  const submit = () => {
    if (!product || !maxOffer) return
    addBuyerRequest({
      product,
      maxOffer: Number(maxOffer),
      radiusKm,
      condition,
    })
    setProduct('')
    setMaxOffer('')
    setOpen(false)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BackHeader
        title="Buyer Requests"
        right={
          <button
            onClick={() => setOpen((o) => !o)}
            className="icon-btn h-9 w-9 bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_4px_14px_-4px_rgba(245,166,35,0.6)]"
          >
            <Plus size={16} className={`transition-transform ${open ? 'rotate-45' : ''}`} />
          </button>
        }
      />

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {open && (
          <div className="sheet-enter card-elevated space-y-3 rounded-xl border border-accent/30 bg-accent/5 p-3">
            <p className="text-sm font-medium text-ink">Find me a product</p>
            <input
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              placeholder="Product, e.g. Samsung S24 Ultra"
              className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
            />
            <div className="flex gap-2">
              <input
                type="number"
                value={maxOffer}
                onChange={(e) => setMaxOffer(e.target.value)}
                placeholder="Maximum offer (NLe)"
                className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
              />
              <select
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="rounded-xl border border-border bg-surface-2 px-2 py-2 text-sm text-ink outline-none"
              >
                {[5, 10, 25].map((r) => (
                  <option key={r} value={r}>
                    {r} km
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              {(['new', 'used', 'either'] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setCondition(c)}
                  className={`tap-flash rounded-full border px-3 py-1.5 text-xs capitalize transition-all active:scale-95 ${
                    condition === c ? 'glow-accent-ring border-accent bg-accent/15 text-accent' : 'border-border text-muted'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              onClick={submit}
              className="btn-primary w-full py-2.5 text-sm"
            >
              Submit request
            </button>
          </div>
        )}

        {buyerRequests.length === 0 && !open && (
          <EmptyState
            icon={Search}
            title="No buyer requests yet"
            hint="Tell DEALEONE what you're looking for and nearby sellers will be notified."
          />
        )}

        {buyerRequests.map((r) => (
          <div key={r.id} className="card-elevated rounded-xl border border-border bg-surface p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink">{r.product}</p>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] capitalize ${
                  r.status === 'matched'
                    ? 'border-good/30 bg-good/10 text-good'
                    : 'border-accent/30 bg-accent/10 text-accent'
                }`}
              >
                {r.status}
              </span>
            </div>
            <p className="text-xs text-muted">
              Up to {formatPrice(r.maxOffer)} · within {r.radiusKm} km · {r.condition}
            </p>
            {r.responses > 0 && (
              <p className="mt-1 text-xs text-accent">{r.responses} seller responses</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
