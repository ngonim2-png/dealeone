import { useState, type ReactNode } from 'react'
import { Camera, Sparkles, CheckCircle2, Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav'
import TopBar from '../components/TopBar'
import { useApp } from '../context/AppContext'
import { CATEGORY_META, type Category, type Condition } from '../types'
import { DETECTION_CATALOG, detectFromEmoji, type DetectedProduct } from '../data/detectionCatalog'
import { formatPrice } from '../lib/format'
import { USER_LOCATION } from '../lib/geo'

const STEPS = ['Photos', 'AI detect', 'Details', 'Location', 'Publish']
const LISTING_FEE = 25

export default function Sell() {
  const navigate = useNavigate()
  const { publishListing } = useApp()
  const [step, setStep] = useState(0)
  const [photo, setPhoto] = useState<string | null>(null)
  const [detecting, setDetecting] = useState(false)
  const [detected, setDetected] = useState<DetectedProduct | null>(null)

  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<Category>('electronics')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [negotiable, setNegotiable] = useState(true)
  const [condition, setCondition] = useState<Condition>('used')
  const [quantity, setQuantity] = useState('1')

  const [approxLocation, setApproxLocation] = useState(true)
  const [duration, setDuration] = useState(3)
  const [publishing, setPublishing] = useState(false)
  const [publishedId, setPublishedId] = useState<string | null>(null)

  const capturePhoto = (emoji: string) => {
    setPhoto(emoji)
    setDetecting(true)
    setStep(1)
    setTimeout(() => {
      const d = detectFromEmoji(emoji)
      setDetected(d)
      setTitle(d.title)
      setCategory(d.category)
      setCondition(d.condition)
      setPrice(String(Math.round((d.suggestedPriceMin + d.suggestedPriceMax) / 2)))
      setDescription(
        `${d.title}. In ${d.condition} condition. Message for more details or to arrange a viewing.`,
      )
      setDetecting(false)
    }, 1100)
  }

  const goDetails = () => setStep(2)
  const goLocation = () => setStep(3)

  const publish = async () => {
    setPublishing(true)
    try {
      // brief pause so the "Processing…" state reads as a real payment/publish step
      await new Promise((r) => setTimeout(r, 700))
      const created = await publishListing({
        category,
        title: title || 'Untitled listing',
        description,
        price: Number(price) || 0,
        negotiable,
        condition,
        quantity: Number(quantity) || 1,
        lat: USER_LOCATION.lat + (Math.random() - 0.5) * 0.01,
        lng: USER_LOCATION.lng + (Math.random() - 0.5) * 0.01,
        approxLocation,
        durationMonths: duration,
        images: [photo ?? CATEGORY_META[category].emoji],
      })
      setPublishedId(created.id)
      setStep(4)
    } catch (err) {
      console.error('publish failed', err)
      alert('Could not publish the listing — check the API server is running and try again.')
    } finally {
      setPublishing(false)
    }
  }

  const reset = () => {
    setStep(0)
    setPhoto(null)
    setDetected(null)
    setTitle('')
    setDescription('')
    setPrice('')
    setPublishedId(null)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <div className="px-4 pb-3 pt-1">
        <h1 className="text-base font-semibold text-ink">List a product</h1>
        <div className="mt-3 flex items-center gap-1">
          {STEPS.map((s, i) => (
            <div key={s} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <div
                className={`h-1 w-full rounded-full transition-all ${i <= step ? 'bg-accent shadow-[0_0_6px_rgba(245,166,35,0.7)]' : 'bg-border'}`}
              />
              <span className={`max-w-full truncate text-[9px] ${i === step ? 'text-accent' : 'text-muted'}`}>
                {s}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {step === 0 && (
          <div>
            <p className="mb-3 text-sm text-muted">
              Take or upload photographs. Tap a slot to simulate a camera capture.
            </p>
            <div className="grid grid-cols-3 gap-3">
              <PhotoSlot filled={photo} onPick={capturePhoto} />
              <EmptySlot />
              <EmptySlot />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="pt-6 text-center">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-surface-2 text-4xl">
              {photo}
            </div>
            {detecting ? (
              <div className="flex items-center justify-center gap-2 text-sm text-muted">
                <Loader2 size={16} className="animate-spin text-accent" /> AI is analyzing your photo…
              </div>
            ) : (
              detected && (
                <div className="glow-accent-ring card-elevated mx-auto max-w-xs rounded-2xl border border-accent/30 bg-accent/10 p-4 text-left">
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-accent">
                    <Sparkles size={13} /> AI detected: {detected.title.split(' ').slice(0, 3).join(' ')}
                  </p>
                  <p className="text-xs text-muted">Category — {CATEGORY_META[detected.category].label}</p>
                  <p className="text-xs text-muted">Title — {detected.title}</p>
                  <p className="text-xs text-muted">
                    Suggested keywords — {detected.keywords.join(', ')}
                  </p>
                  <button onClick={goDetails} className="btn-primary mt-4 w-full py-2.5 text-sm">
                    Confirm & continue
                  </button>
                </div>
              )
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <Field label="Category">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
              >
                {(Object.keys(CATEGORY_META) as Category[]).map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_META[c].emoji} {CATEGORY_META[c].label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Title">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
              />
            </Field>
            <Field label="Description">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price (NLe)">
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
                />
              </Field>
              <Field label="Quantity">
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
                />
              </Field>
            </div>
            <Field label="Condition">
              <div className="flex gap-2">
                {(['new', 'used', 'refurbished'] as Condition[]).map((c) => (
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
            </Field>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={negotiable}
                onChange={(e) => setNegotiable(e.target.checked)}
                className="h-4 w-4 accent-[#f5a623]"
              />
              Price is negotiable
            </label>
            <button
              onClick={goLocation}
              disabled={!title || !price}
              className="btn-primary mt-2 w-full text-sm"
            >
              Continue
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-surface p-3">
              <p className="text-xs text-muted">GPS location captured</p>
              <p className="text-sm text-ink">{USER_LOCATION.label}</p>
              <label className="mt-2 flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={approxLocation}
                  onChange={(e) => setApproxLocation(e.target.checked)}
                  className="h-4 w-4 accent-[#f5a623]"
                />
                Show approximate location to buyers (recommended for private sellers)
              </label>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Listing duration</p>
              <div className="flex gap-2">
                {[1, 3, 6].map((m) => (
                  <button
                    key={m}
                    onClick={() => setDuration(m)}
                    className={`tap-flash flex-1 rounded-xl border py-2 text-xs font-medium transition-all active:scale-95 ${
                      duration === m ? 'glow-accent-ring border-accent bg-accent/15 text-accent' : 'border-border text-muted'
                    }`}
                  >
                    {m} {m === 1 ? 'month' : 'months'}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted">Listing fee</span>
                <span className="font-semibold text-ink">{formatPrice(LISTING_FEE)}</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Minimum listing fee. Priority placement and featured upgrades available after publishing.
              </p>
            </div>

            <button
              onClick={publish}
              disabled={publishing}
              className="btn-primary w-full text-sm"
            >
              {publishing ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Processing…
                </>
              ) : (
                `Pay ${formatPrice(LISTING_FEE)} & Publish`
              )}
            </button>
          </div>
        )}

        {step === 4 && publishedId && (
          <div className="flex flex-col items-center pt-10 text-center">
            <div className="relative mb-4 flex h-16 w-16 items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-good/15 blur-md" />
              <CheckCircle2 size={48} className="relative text-good" />
            </div>
            <h2 className="mb-1 text-base font-semibold text-ink">Listing is live!</h2>
            <p className="mb-6 max-w-xs text-sm text-muted">
              {title} is now visible on the map to nearby buyers.
            </p>
            <div className="flex w-full max-w-xs flex-col gap-2">
              <button
                onClick={() => navigate(`/listing/${publishedId}`)}
                className="btn-primary w-full text-sm"
              >
                View listing
              </button>
              <button onClick={reset} className="btn-secondary w-full text-sm"
              >
                List another product
              </button>
            </div>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  )
}

function PhotoSlot({ filled, onPick }: { filled: string | null; onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="tap-flash flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-surface-2 text-2xl transition-transform active:scale-[0.97]"
      >
        {filled ?? <Camera size={22} className="text-muted" />}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-10 mt-1 grid w-40 grid-cols-3 gap-1 rounded-xl border border-border bg-surface p-2 shadow-xl">
          {DETECTION_CATALOG.map((d) => (
            <button
              key={d.emoji}
              onClick={() => {
                onPick(d.emoji)
                setOpen(false)
              }}
              className="tap-flash flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2 text-lg transition-transform active:scale-90"
            >
              {d.emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function EmptySlot() {
  return (
    <div className="flex aspect-square w-full items-center justify-center rounded-xl border border-dashed border-border text-muted">
      +
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">{label}</label>
      {children}
    </div>
  )
}
