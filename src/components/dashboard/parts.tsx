import { Link } from 'react-router'
import { useId, type ReactNode } from 'react'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { GAvatar } from '@/components/ui-kit'
import { Button, EmptyState, Skeleton, StatusBadge } from '@/components/ds'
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
          <span key={s} className={cn('h-[3px] flex-1 rounded-full', i < done ? (ended ? 'bg-muted-foreground/40' : 'bg-primary') : 'bg-v3-line')} />
        ))}
      </span>
      <span className="mt-1.5 flex justify-between text-xs leading-none text-muted-foreground" aria-hidden>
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

export const ROW = 'focus-ring group flex items-center gap-3.5 border-t border-v3-line px-4 py-3 transition-colors duration-fast hover:bg-v3-grey sm:px-5'
export const ROW_STILL = 'flex items-center gap-3.5 border-t border-v3-line px-4 py-3 sm:px-5'

export function RowText({ title, text }: { title: ReactNode; text?: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-semibold leading-snug">{title}</span>
      {text && <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted-foreground">{text}</span>}
    </span>
  )
}

export function DashPanel({ title, action, children, className }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn('surface min-w-0 overflow-hidden', className)}>
      <div className="flex min-h-14 items-center justify-between gap-4 px-4 py-3 sm:px-5">
        <h2 id={id} className="text-base font-semibold tracking-[-0.01em]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function PanelLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} viewTransition className="tap-target focus-ring rounded-sm text-sm font-medium text-v3-ink-2 underline-offset-[3px] hover:text-v3-accent hover:underline">{children}</Link>
}

export function DashHeader({ title, line, stats, tabs }: {
  title: string
  line: string
  stats: { label: string; value: string | number; href?: string; hint?: string; linkLabel?: string }[]
  tabs?: ReactNode
}) {
  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight tracking-[-0.025em] sm:text-[28px]">{title}</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">{line}</p>
        </div>
        <dl className="flex w-full sm:w-auto">
          {stats.map((s) => (
            <div key={s.label} title={s.hint} className="flex min-w-0 flex-1 flex-col-reverse border-l border-v3-line px-3 first:border-l-0 first:pl-0 sm:min-w-[84px] sm:flex-none sm:px-5 sm:first:border-l sm:first:pl-5 sm:last:pr-0">
              <dt className="truncate text-[13px] text-muted-foreground">{s.label}</dt>
              <dd className="text-2xl font-semibold leading-tight tracking-[-0.02em] tabular-nums">
                {s.href ? <Link to={s.href} className="tap-target focus-ring rounded-sm hover:text-v3-accent" aria-label={s.linkLabel}>{s.value}</Link> : s.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>
      {tabs && <div className="mt-6">{tabs}</div>}
    </div>
  )
}

export function NextStep({ title, body, to, label, done }: { title: string; body?: string; to: string; label: string; done?: number }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="grid items-center gap-x-8 gap-y-5 rounded-card border border-v3-line bg-card p-5 shadow-md sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6">
      <div className="min-w-0">
        <h2 id={id} className="text-xl font-semibold leading-snug tracking-[-0.018em]">{title}</h2>
        {body && <p className="mt-1 text-[15px] text-muted-foreground">{body}</p>}
      </div>
      {done !== undefined && (
        <ol className="grid grid-cols-5 gap-1.5 sm:order-last sm:col-span-2" aria-label={`Stage ${done} of ${REFERRAL_STAGES.length}: ${REFERRAL_STAGES[done - 1]}`}>
          {REFERRAL_STAGES.map((s, i) => (
            <li key={s} className={cn('border-t-[3px] pt-2.5 text-xs sm:text-[13px]', i < done ? 'border-v3-brand text-v3-ink-2' : 'border-v3-line text-muted-foreground', i === done - 1 && 'font-semibold text-foreground')}>{s}</li>
          ))}
        </ol>
      )}
      <Button asChild size="lg" className="w-full sm:w-auto"><Link to={to} viewTransition>{label}</Link></Button>
    </section>
  )
}

export function DashColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_312px]">
      <div className="grid min-w-0 grid-cols-1 gap-5">{main}</div>
      <div className="grid min-w-0 grid-cols-1 gap-5">{side}</div>
    </div>
  )
}

export function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={ROW_STILL}>
          <Skeleton className="size-9 shrink-0 !rounded-full" />
          <div className="flex-1 space-y-2"><Skeleton className="h-3 w-2/5" /><Skeleton className="h-3 w-3/5" /></div>
        </div>
      ))}
    </div>
  )
}

export function PanelEmpty(props: { icon?: LucideIcon; title: string; description?: ReactNode; action?: ReactNode }) {
  return <EmptyState {...props} compact className="border-t border-v3-line py-10" />
}

function StageBars({ status }: { status: ReferralRequest['status'] }) {
  const { done, ended } = referralProgress(status)
  return (
    <span className="hidden w-[116px] shrink-0 grid-cols-5 gap-[5px] sm:grid" role="img" aria-label={`Stage ${done} of ${REFERRAL_STAGES.length}`}>
      {REFERRAL_STAGES.map((s, i) => <span key={s} className={cn('h-[3px] rounded-full', i < done ? (ended ? 'bg-v3-field' : 'bg-v3-brand') : 'bg-v3-line')} />)}
    </span>
  )
}

export function ReferralRow({
  r, actor, otherName, otherId, href, company,
}: { r: ReferralRequest; actor: ReferralActor; otherName: string; otherId?: string; href: string; company?: string }) {
  const next = referralNextStep(r.status, actor, { name: firstName(otherName), company })
  const other = otherName || 'Unknown'
  return (
    <li>
      <Link to={href} viewTransition className={ROW}>
        <GAvatar name={otherName || '?'} userId={otherId} className="size-9 text-[13px]" />
        <RowText
          title={actor === 'requester' ? (r.role || 'Open role') : other}
          text={next ?? (actor === 'requester' ? other : (r.role || 'Open role'))}
        />
        <StageBars status={r.status} />
        <StatusBadge status={r.status} className="sm:min-w-[82px]" />
        <ChevronRight className="hidden size-[18px] shrink-0 text-v3-field transition-transform duration-base ease-out group-hover:translate-x-0.5 sm:block" strokeWidth={1.75} aria-hidden />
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
