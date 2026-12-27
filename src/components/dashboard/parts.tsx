import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { GAvatar } from '@/components/ui-kit'
import { StatusBadge } from '@/components/ds'
import type { ReferralRequest } from '@/data/constants'
import { referralNextStep } from '@/lib/referralNextStep'
import type { ReferralActor } from '@/lib/referralFlow'
import { REFERRAL_STAGES, referralProgress } from '@/lib/referralStage'
import { cn } from '@/lib/utils'

export function StageTrack({ status, className }: { status: ReferralRequest['status']; className?: string }) {
  const { done, ended } = referralProgress(status)
  const current = ended ? '' : REFERRAL_STAGES[Math.min(done, REFERRAL_STAGES.length) - 1]
  return (
    <span className={cn('block', className)} role="img" aria-label={ended ? `Stopped: ${ended}` : `Stage ${done} of ${REFERRAL_STAGES.length}: ${current}`}>
      <span className="flex gap-1.5" aria-hidden>
        {REFERRAL_STAGES.map((s, i) => (
          <span key={s} className={cn('h-[3px] flex-1 rounded-full', i < done ? (ended ? 'bg-muted-foreground/40' : 'bg-primary') : 'bg-foreground/[0.08]')} />
        ))}
      </span>
      <span className="mt-1.5 flex justify-between text-[11px] leading-none text-muted-foreground" aria-hidden>
        {REFERRAL_STAGES.map((s, i) => (
          <span key={s} className={cn(!ended && i === done - 1 && 'font-semibold text-foreground')}>{s}</span>
        ))}
      </span>
    </span>
  )
}

export function greeting(now = new Date()): string {
  const h = now.getHours()
  if (h < 5) return 'Good evening'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function firstName(name: string | undefined | null): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? ''
}

export function ReferralRow({
  r, actor, otherName, otherId, href, company,
}: { r: ReferralRequest; actor: ReferralActor; otherName: string; otherId?: string; href: string; company?: string }) {
  const next = referralNextStep(r.status, actor, { name: firstName(otherName), company })
  return (
    <li>
      <Link
        to={href}
        className="focus-ring group -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[hsl(var(--surface-hover))]"
      >
        <GAvatar name={otherName || '?'} userId={otherId} className="size-10 text-xs" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{actor === 'requester' ? (r.role || 'Open role') : (otherName || 'Unknown')}</span>
          <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">
            {actor === 'requester' ? (otherName || 'Unknown') : (r.role || 'Open role')}{next ? ` · ${next}` : ''}
          </span>
        </span>
        <StageTrack status={r.status} className="hidden w-[300px] shrink-0 lg:block xl:w-[360px]" />
        <span className={cn('shrink-0', !referralProgress(r.status).ended && r.status !== 'closed' && 'lg:hidden')}><StatusBadge status={r.status} /></span>
        <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 sm:block" aria-hidden />
      </Link>
    </li>
  )
}

export function ActivityList({ items, limit = 5 }: { items: { id: string; text: string; time: string }[]; limit?: number }) {
  return (
    <ol className="space-y-3">
      {items.slice(0, limit).map((a) => (
        <li key={a.id} className="flex gap-3">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/70" aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm leading-snug">{a.text}</span>
            <span className="text-xs text-muted-foreground">{a.time}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
