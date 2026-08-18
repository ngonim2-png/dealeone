import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Send, BadgeCheck } from 'lucide-react'
import BackHeader from '../components/BackHeader'
import { useApp } from '../context/AppContext'
import { CATEGORY_META } from '../types'
import { formatPrice, timeAgo } from '../lib/format'

const AUTO_REPLIES = [
  'Thanks for reaching out — yes, still available.',
  'Sure, that works. When would you like to collect it?',
  "I'll check and get back to you shortly.",
  'Yes, I can do that price.',
]

export default function ChatThread() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { conversations, listings, sellers, currentUser, sendMessage, appendSimulatedReply, markConversationRead, loadThread } =
    useApp()
  const [text, setText] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  const convo = conversations.find((c) => c.id === id)
  const listing = convo ? listings.find((l) => l.id === convo.listingId) : undefined
  const seller = convo ? sellers.find((s) => s.id === convo.sellerId) : undefined

  useEffect(() => {
    if (id) loadThread(id).catch((err) => console.error('load thread failed', err))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    if (convo && convo.unreadCount > 0) markConversationRead(convo.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convo?.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [convo?.messages.length])

  if (!convo || !listing || !seller) {
    return (
      <div className="flex min-h-screen flex-col">
        <BackHeader title="Conversation" />
        <p className="p-6 text-center text-sm text-muted">Conversation not found.</p>
      </div>
    )
  }

  const send = () => {
    if (!text.trim()) return
    const value = text.trim()
    setText('')
    sendMessage(convo.id, value).catch((err) => console.error('send message failed', err))
    // Simulated seller auto-reply for demo liveliness — local-only, not persisted (see
    // AppContext.appendSimulatedReply): there's no real seller session to send it from yet.
    const reply = AUTO_REPLIES[Math.floor(Math.random() * AUTO_REPLIES.length)]
    setTimeout(() => appendSimulatedReply(convo.id, seller.id, reply), 1200 + Math.random() * 800)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BackHeader
        title={seller.name}
        right={
          seller.verificationLevel >= 3 ? <BadgeCheck size={16} className="text-good" /> : undefined
        }
      />

      <button
        onClick={() => navigate(`/listing/${listing.id}`)}
        className="card-elevated card-interactive mx-3 mt-2 flex items-center gap-2 rounded-xl border border-border bg-surface p-2 text-left"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2 text-lg">
          {listing.images[0] ?? CATEGORY_META[listing.category].emoji}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-ink">{listing.title}</p>
          <p className="text-xs text-accent">{formatPrice(listing.price)}</p>
        </div>
      </button>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {convo.messages.length === 0 && (
          <p className="pt-8 text-center text-xs text-muted">
            Say hello to {seller.name.split(' ')[0]} about {listing.title}.
          </p>
        )}
        {convo.messages.map((m) => {
          const mine = m.senderId === currentUser?.id
          if (m.type === 'offer' || m.type === 'counter_offer') {
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className="max-w-[75%] rounded-2xl border border-accent/40 bg-accent/10 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-accent">
                    {m.type === 'counter_offer' ? 'Counter offer' : 'Offer'}
                  </p>
                  <p className="text-sm font-semibold text-ink">{formatPrice(m.amount ?? 0)}</p>
                  {m.text && <p className="mt-0.5 text-xs text-muted">{m.text}</p>}
                  <p className="mt-1 text-[10px] text-muted">{timeAgo(m.createdAt)} ago</p>
                </div>
              </div>
            )
          }
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                  mine ? 'bg-accent text-bg' : 'bg-surface-2 text-ink'
                }`}
              >
                <p>{m.text}</p>
                <p className={`mt-0.5 text-[10px] ${mine ? 'text-bg/70' : 'text-muted'}`}>
                  {timeAgo(m.createdAt)} ago
                </p>
              </div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>

      <div className="flex items-center gap-2 border-t border-border p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Type a message…"
          className="flex-1 rounded-full border border-border bg-surface-2 px-4 py-2.5 text-sm text-ink outline-none transition-all focus:border-accent focus:shadow-[0_0_0_3px_rgba(245,166,35,0.15)]"
        />
        <button
          onClick={send}
          className="icon-btn h-10 w-10 shrink-0 bg-gradient-to-b from-accent-2 to-accent text-bg shadow-[0_4px_14px_-4px_rgba(245,166,35,0.6)]"
          aria-label="Send"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  )
}
