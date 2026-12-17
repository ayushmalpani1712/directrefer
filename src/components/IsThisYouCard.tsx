import { useState } from 'react'
import { BadgeCheck, PenLine, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import { useConfirmCard } from '@/hooks/useConfirmCard'
import { SmartFill } from '@/components/SmartFill'

const ROLE_LABELS: Record<string, string> = {
  student: 'Job Seeker',
  professional: 'Professional',
  recruiter: 'Recruiter',
}

export function IsThisYouCard() {
  const { user } = useAuth()
  const { role } = useApp()
  const { pending, name, companyGuess, confirm, dismiss } = useConfirmCard()
  const [smartOpen, setSmartOpen] = useState(false)

  if (role !== 'recruiter' || !pending || !user) return null

  const meta = user.user_metadata ?? {}
  const photo =
    (typeof meta.picture === 'string' && meta.picture) ||
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    ''
  const roleKey = role

  return (
    <>
      <div
        data-testid="is-this-you-card"
        className="mb-4 rounded-2xl border border-primary/25 bg-primary/[0.04] p-4"
        role="dialog"
        aria-label="Is this you?"
      >
        <div className="flex items-start gap-3">
          {photo ? (
            <img
              src={photo}
              alt=""
              referrerPolicy="no-referrer"
              className="h-12 w-12 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {name.charAt(0).toUpperCase() || '?'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold">Is this you?</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {ROLE_LABELS[roleKey] ?? ''}
              </span>
            </div>
            <p className="truncate text-base font-bold">{name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email} · only you can see this
            </p>
            {companyGuess && (
              <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span className="font-medium">{companyGuess}</span>
                <span className="rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-600">
                  Self-declared
                </span>
                <span className="text-muted-foreground">suggested from your work email</span>
              </p>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              Only share what’s already public. Don’t share confidential company information.
            </p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Button type="button" className="flex-1" onClick={() => void confirm()}>
            Confirm
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => setSmartOpen(true)}
          >
            <PenLine className="mr-1.5 h-4 w-4" /> Edit
          </Button>
        </div>
        <button
          type="button"
          className="tap-target relative mt-2 flex h-9 w-full items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          onClick={dismiss}
        >
          <Sparkles className="h-3.5 w-3.5" /> Fill it in later from my profile
        </button>
      </div>
      <SmartFill open={smartOpen} onOpenChange={setSmartOpen} />
    </>
  )
}
