import { Button } from '@/components/ds'
import { useState } from 'react'
import { BadgeCheck, PenLine } from 'lucide-react'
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
        className="mb-4 rounded-xl border border-v3-line bg-v3-grey p-5"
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
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-v3-raised text-sm font-semibold text-v3-ink-2">
              {name.charAt(0).toUpperCase() || '?'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold">Is this you?</span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground">
                {ROLE_LABELS[roleKey] ?? ''}
              </span>
            </div>
            <p className="truncate text-base font-semibold">{name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email}. Only you can see this.
            </p>
            {companyGuess && (
              <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                <BadgeCheck className="size-4 text-v3-ok" aria-hidden />
                <span className="font-medium">{companyGuess}</span>
                <span className="rounded-full bg-v3-warn-soft px-2 py-0.5 text-xs font-medium text-v3-warn">
                  Self-declared
                </span>
                <span className="text-muted-foreground">suggested from your work email</span>
              </p>
            )}
            <p className="mt-1 text-2xs text-muted-foreground">
              Only share what’s already public. Don’t share confidential company information.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={() => void confirm()}>
            Confirm
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setSmartOpen(true)}
          >
            <PenLine className="mr-1.5 h-4 w-4" /> Edit
          </Button>
          <button
            type="button"
            className="tap-target relative inline-flex h-9 items-center px-2 text-sm text-muted-foreground hover:text-foreground"
            onClick={dismiss}
          >
            Fill it in later from my profile
          </button>
        </div>
      </div>
      <SmartFill open={smartOpen} onOpenChange={setSmartOpen} />
    </>
  )
}
