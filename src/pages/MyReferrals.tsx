import { useBusy } from '@/hooks/useBusy'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Ban, CheckCircle2, ChevronDown, Clock, Download, FileCheck, MessageSquare, Send, ShieldCheck, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button, EmptyState, PageHeader, SkeletonRows, StatGrid, StatTile, StatusBadge, Surface } from '@/components/ds'
import { GAvatar } from '@/components/ui-kit'
import { LinkedInShareButton } from '@/components/LinkedInShareButton'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ReferralTimeline } from '@/components/referral/ReferralTimeline'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { type ReferralRequest, type ReferralStatus, getMessagesPath, profileUrl, REFERRAL_RELATIONSHIPS } from '@/data/constants'
import { allowedActions } from '@/lib/referralFlow'
import { referralNextStep } from '@/lib/referralNextStep'
import { exportReferralsCSV } from '@/lib/export'
import { cn } from '@/lib/utils'

type Tab = 'all' | 'waiting' | 'accepted' | 'referral_submitted' | 'application_submitted' | 'ended'

const TABS: { key: Tab; label: string; match: (s: ReferralStatus) => boolean }[] = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'waiting', label: 'Waiting', match: (s) => s === 'requested' || s === 'under_review' },
  { key: 'accepted', label: 'Accepted', match: (s) => s === 'accepted' },
  { key: 'referral_submitted', label: 'Referred', match: (s) => s === 'referral_submitted' },
  { key: 'application_submitted', label: 'Applied', match: (s) => s === 'application_submitted' },
  { key: 'ended', label: 'Closed', match: (s) => s === 'closed' || s === 'declined' || s === 'withdrawn' || s === 'expired' },
]

export default function MyReferrals() {
  const { requests, professionals, loading, startConversation, cancelReferral, updateApplicationStatus, role } = useApp()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [withdrawing, setWithdrawing] = useState<ReferralRequest | null>(null)

  const mine = useMemo(() => requests.filter((r) => r.requesterId === user?.id), [requests, user?.id])
  const current = TABS.find((t) => t.key === tab)!
  const filtered = useMemo(() => mine.filter((r) => current.match(r.status)), [mine, current])

  const run = async (r: ReferralRequest, key: string, action: () => Promise<boolean>, success: string) => {
    setBusy(`${r.id}:${key}`)
    try {
      if (await action()) toast.success(success)
    } finally {
      setBusy(null)
    }
  }

  const messaging = useBusy()
  const message = (r: ReferralRequest) => messaging.run(async () => {
    const convId = await startConversation(r.professionalId)
    if (convId) navigate(`${getMessagesPath(role)}?conversation=${convId}`)
  }, r.id)

  const count = (s: (st: ReferralStatus) => boolean) => mine.filter((r) => s(r.status)).length

  return (
    <div className="space-y-8">
      <PageHeader
        title="My referrals"
        description="Every request, from sent to closed."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => { exportReferralsCSV(mine); toast.success('Downloaded as CSV') }}
              disabled={mine.length === 0}
            >
              <Download className="size-4" aria-hidden /> Export
            </Button>
            <Button asChild>
              <Link to="/job-seeker/professionals"><Send className="size-4" aria-hidden /> New request</Link>
            </Button>
          </>
        }
      />

      <StatGrid>
        <StatTile label="Sent" value={mine.length} icon={Send} />
        <StatTile label="Waiting" value={count(TABS[1].match)} icon={Clock} />
        <StatTile label="Accepted" value={count((s) => s === 'accepted')} icon={CheckCircle2} />
        <StatTile label="Referred" value={count((s) => s === 'referral_submitted' || s === 'application_submitted' || s === 'closed')} icon={FileCheck} />
      </StatGrid>

      <div role="tablist" aria-label="Filter referrals" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {TABS.map((t) => {
          const active = t.key === tab
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={cn(
                'focus-ring tap-target relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
                active ? 'border-primary/40 bg-primary/10 text-foreground' : 'border-[hsl(var(--surface-border))] text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{count(t.match)}</span>
            </button>
          )
        })}
      </div>

      {loading ? (
        <Surface><SkeletonRows rows={5} /></Surface>
      ) : filtered.length === 0 ? (
        <Surface>
          <EmptyState
            icon={Send}
            title={tab === 'all' ? 'No requests yet' : `Nothing in ${current.label.toLowerCase()}`}
            description={tab === 'all' ? 'Find a professional at a company you want to join and ask for a referral.' : 'Requests move here as they progress.'}
            action={tab === 'all' ? <Button asChild size="sm"><Link to="/job-seeker/professionals">Find professionals</Link></Button> : undefined}
          />
        </Surface>
      ) : (
        <ul className="space-y-3">
          {filtered.map((r) => {
            const p = professionals.find((x) => x.id === r.professionalId)
            const proName = p?.name || r.professionalName || 'Professional'
            const company = p?.company ?? ''
            const actions = allowedActions(r.status, 'requester')
            const expanded = open === r.id
            const relationship = r.relationshipType ? REFERRAL_RELATIONSHIPS.find((x) => x.value === r.relationshipType)?.label : undefined
            const panelId = `ref-${r.id}`
            return (
              <li key={r.id}>
                <Surface padding="none" className={cn('overflow-hidden transition-colors', expanded && 'border-primary/30')}>
                  <button
                    type="button"
                    onClick={() => setOpen(expanded ? null : r.id)}
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    className="focus-ring flex w-full items-center gap-3 p-4 text-left sm:p-5"
                  >
                    <GAvatar name={proName} userId={r.professionalId} className="size-10 text-xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.role || 'Open role'}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {[company, proName, r.date].filter(Boolean).join(' · ')}
                      </span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground/90">
                        {referralNextStep(r.status, 'requester', { name: proName.split(' ')[0], company })}
                      </span>
                    </span>
                    <StatusBadge status={r.status} />
                    <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-base', expanded && 'rotate-180')} aria-hidden />
                  </button>

                  {expanded && (
                    <div id={panelId} className="grid gap-6 border-t border-[hsl(var(--surface-border))] p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                      <ReferralTimeline r={r} actor="requester" otherName={proName} company={company} />
                      <div className="space-y-4">
                        {(relationship || r.policyAcknowledged) && (
                          <div className="flex flex-wrap gap-1.5">
                            {relationship && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                                <Users className="size-3" aria-hidden /> {relationship}
                              </span>
                            )}
                            {r.policyAcknowledged && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success">
                                <ShieldCheck className="size-3" aria-hidden /> Policy read
                              </span>
                            )}
                          </div>
                        )}
                        {r.note && <p className="text-sm text-muted-foreground">“{r.note}”</p>}
                        <div className="flex flex-wrap gap-2">
                          {actions.includes('mark_applied') && (
                            <Button size="sm" loading={busy === `${r.id}:applied`} onClick={() => run(r, 'applied', () => updateApplicationStatus(r.id, 'application_submitted'), 'Marked as applied')}>
                              Mark as applied
                            </Button>
                          )}
                          {actions.includes('close') && (
                            <Button size="sm" variant="secondary" loading={busy === `${r.id}:close`} onClick={() => run(r, 'close', () => updateApplicationStatus(r.id, 'closed'), 'Referral closed')}>
                              Close
                            </Button>
                          )}
                          {actions.includes('cancel') && (
                            <Button size="sm" variant="danger" loading={busy === `${r.id}:cancel`} onClick={() => setWithdrawing(r)}>
                              <Ban className="size-3.5" aria-hidden /> Withdraw
                            </Button>
                          )}
                          {r.status === 'accepted' && company && (
                            <LinkedInShareButton role={r.role} company={company} professionalName={proName} size="sm" showCopy={false} />
                          )}
                          <Button size="sm" variant="secondary" loading={messaging.busyKey === r.id} disabled={messaging.busy} onClick={() => message(r)}>
                            <MessageSquare className="size-3.5" aria-hidden /> Message
                          </Button>
                          {p && (
                            <Button size="sm" variant="ghost" asChild>
                              <Link to={profileUrl('professional', p.id, p.slug)}>View profile</Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </Surface>
              </li>
            )
          })}
        </ul>
      )}
      <ConfirmDialog
        open={!!withdrawing}
        onOpenChange={(open) => { if (!open) setWithdrawing(null) }}
        title="Withdraw this request?"
        description="The professional will no longer see it. You can send a new request later."
        confirmLabel="Withdraw"
        variant="destructive"
        onConfirm={() => {
          const r = withdrawing
          setWithdrawing(null)
          if (r) run(r, 'cancel', () => cancelReferral(r.id), 'Request withdrawn')
        }}
      />
    </div>
  )
}
