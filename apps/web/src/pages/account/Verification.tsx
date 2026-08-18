import { Check, Lock } from 'lucide-react'
import BackHeader from '../../components/BackHeader'
import { useApp } from '../../context/AppContext'
import type { VerificationLevel } from '../../types'
import { VERIFICATION_LABELS } from '../../types'

const DESCRIPTIONS: Record<VerificationLevel, string> = {
  0: 'Not started.',
  1: 'Confirm your phone number by OTP.',
  2: 'Upload a government ID for identity checks.',
  3: 'Complete your first successful sale and seller history review.',
  4: 'Register documentation for your business to unlock storefronts and advertising.',
}

export default function Verification() {
  const { currentUser } = useApp()
  const levels: VerificationLevel[] = [1, 2, 3, 4]

  if (!currentUser) return null // App.tsx only renders this route once bootstrap is ready

  return (
    <div className="flex min-h-screen flex-col">
      <BackHeader title="Verification" />
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        <p className="text-sm text-muted">
          Verification builds trust with buyers and sellers on DEALEONE. Higher levels unlock more
          features and appear as a trust badge on your listings.
        </p>
        {levels.map((lvl) => {
          const done = currentUser.verificationLevel >= lvl
          const isNext = currentUser.verificationLevel + 1 === lvl
          return (
            <div
              key={lvl}
              className={`flex items-start gap-3 rounded-xl border p-3 ${
                done ? 'border-good/30 bg-good/5' : 'border-border bg-surface'
              }`}
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-shadow ${
                  done ? 'bg-good text-bg shadow-[0_0_10px_rgba(53,214,138,0.5)]' : 'bg-surface-2 text-muted'
                }`}
              >
                {done ? <Check size={14} /> : <Lock size={13} />}
              </span>
              <div className="flex-1">
                <p className="text-sm font-medium text-ink">
                  Level {lvl} — {VERIFICATION_LABELS[lvl]}
                </p>
                <p className="text-xs text-muted">{DESCRIPTIONS[lvl]}</p>
              </div>
              {isNext && (
                <button className="btn-primary shrink-0 self-center px-3 py-1.5 text-[11px]">
                  Start
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
