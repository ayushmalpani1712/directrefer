import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { GAvatar } from '@/components/ui-kit'
import { StatusBadge } from '@/components/ds'
import type { ReferralRequest } from '@/data/constants'
import { referralNextStep } from '@/lib/referralNextStep'
import type { ReferralActor } from '@/lib/referralFlow'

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
        <GAvatar name={otherName || '?'} userId={otherId} className="size-9 text-xs" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{otherName || 'Unknown'}</span>
            <span className="truncate text-xs text-muted-foreground">· {r.role || 'Open role'}</span>
          </span>
          {next && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{next}</span>}
        </span>
        <StatusBadge status={r.status} />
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
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/50" aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm leading-snug">{a.text}</span>
            <span className="text-xs text-muted-foreground">{a.time}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
