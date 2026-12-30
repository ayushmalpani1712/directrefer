import { useBusy } from '@/hooks/useBusy'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Ban, ChevronDown, Download, MessageSquare, Send, ShieldCheck, Users } from 'lucide-react'
import { toast } from 'sonner'
import { LIST_CARD, LIST_STACK, Button, EmptyState, SkeletonRows, StatusBadge, SegmentedTabs } from '@/components/ds'
import { StageTrack } from '@/components/dashboard/parts'
import { GAvatar } from '@/components/ui-kit'
import { LinkedInShareButton } from '@/components/LinkedInShareButton'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ReferralTimeline } from '@/components/referral/ReferralTimeline'
import { useApp } from '@/context/AppContext'
import { isAcceptedStatus, isReferredStatus, isWaitingStatus } from '@/lib/referralCounts'
import { useAuth } from '@/context/AuthContext'
import { type ReferralRequest, type ReferralStatus, profileUrl, REFERRAL_RELATIONSHIPS, declineFeedback } from '@/data/constants'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import { allowedActions } from '@/lib/referralFlow'
import { referralNextStep } from '@/lib/referralNextStep'
import { referralProgress } from '@/lib/referralStage'
import { exportReferralsCSV } from '@/lib/export'
import { cn } from '@/lib/utils'
import { JobLink } from '@/components/JobLink'
import { RequestsTabs } from '@/components/RequestsTabs'

type Tab = 'all' | 'waiting' | 'accepted' | 'referral_submitted' | 'application_submitted' | 'ended'

const TABS: { key: Tab; label: string; match: (s: ReferralStatus) => boolean }[] = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'waiting', label: 'Waiting', match: isWaitingStatus },
  { key: 'accepted', label: 'Accepted', match: isAcceptedStatus },
  { key: 'referral_submitted', label: 'Referred', match: isReferredStatus },
  { key: 'application_submitted', label: 'Applied', match: (s) => s === 'application_submitted' },
  { key: 'ended', label: 'Closed', match: (s) => s === 'closed' || s === 'declined' || s === 'withdrawn' || s === 'expired' },
]

export default function MyReferrals() {
  const { requests, professionals, loading, startConversation, cancelReferral, updateApplicationStatus } = useApp()
  const messagesPath = useMessagesPath()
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
    if (convId) navigate(`${messagesPath}?conversation=${convId}`)
  }, r.id)

  const count = (s: (st: ReferralStatus) => boolean) => mine.filter((r) => s(r.status)).length

  return (
    <div className="w-full space-y-6">
      <RequestsTabs active="sent" />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight sm:text-[25px] [.mobile-shell_&]:sr-only">My referrals</h1>
          <p className="mt-1.5 [.mobile-shell_&]:mt-0 text-sm text-muted-foreground">Every request, from sent to closed.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => { exportReferralsCSV(mine); toast.success('Downloaded as CSV') }}
            disabled={mine.length === 0}
          >
            <Download className="size-4" aria-hidden /> Export
          </Button>
          <Button asChild>
            <Link to="/app/professionals"><Send className="size-4" aria-hidden /> New request</Link>
          </Button>
        </div>
      </header>

      <SegmentedTabs
        label="Filter referrals"
        variant="pill"
        tabs={TABS.map((t) => ({ key: t.key, label: t.label, count: count(t.match) }))}
        value={tab}
        onChange={setTab}
      />

      <section className={cn((loading || filtered.length === 0) && 'overflow-hidden rounded-lg border border-[hsl(var(--surface-border))] bg-card')}>
        {loading ? (
          <div className="p-5"><SkeletonRows rows={5} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Send}
            title={tab === 'all' ? 'No requests yet' : `Nothing in ${current.label.toLowerCase()}`}
            description={tab === 'all' ? 'Find a professional at a company you want to join and ask for a referral.' : 'Requests move here as they progress.'}
            action={tab === 'all' ? <Button asChild size="sm"><Link to="/app/professionals">Get a referral</Link></Button> : undefined}
          />
        ) : (
          <ul className={LIST_STACK}>
            {filtered.map((r) => {
              const p = professionals.find((x) => x.id === r.professionalId)
              const proName = p?.name || r.professionalName || 'Professional'
              const company = p?.company ?? ''
              const actions = allowedActions(r.status, 'requester')
              const expanded = open === r.id
              const relationship = r.relationshipType ? REFERRAL_RELATIONSHIPS.find((x) => x.value === r.relationshipType)?.label : undefined
              const panelId = `ref-${r.id}`
              return (
                <li key={r.id} className={cn(LIST_CARD, expanded && 'bg-[hsl(var(--surface-hover))]/40')}>
                  <button
                    type="button"
                    onClick={() => setOpen(expanded ? null : r.id)}
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    className="focus-ring flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-[hsl(var(--surface-hover))] sm:px-6"
                  >
                    <GAvatar name={proName} userId={r.professionalId} className="size-10 self-start text-xs sm:self-center" />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-semibold sm:truncate">{r.role || 'Open role'}</span>
                      <span className="mt-0.5 block text-[13px] text-muted-foreground sm:truncate">
                        {[company, proName, r.date].filter(Boolean).join(' · ')}
                      </span>
                      <span className="mt-1 block text-[13px] text-muted-foreground sm:truncate">
                        {referralNextStep(r.status, 'requester', { name: proName.split(' ')[0], company })}
                      </span>
                      {r.status === 'declined' && declineFeedback(r.declineReason) && (
                        <span className="mt-1 block text-[13px] font-medium text-foreground">Reason: {declineFeedback(r.declineReason)}</span>
                      )}
                      <span className="mt-2 block sm:hidden"><StatusBadge status={r.status} /></span>
                    </span>
                    <StageTrack status={r.status} className="hidden w-[300px] shrink-0 lg:block xl:w-[360px]" />
                    <span className={cn('hidden shrink-0 sm:block', !referralProgress(r.status).ended && r.status !== 'closed' && 'lg:hidden')}><StatusBadge status={r.status} /></span>
                    <ChevronDown className={cn('size-4 shrink-0 self-start text-muted-foreground sm:self-center transition-transform duration-base', expanded && 'rotate-180')} aria-hidden />
                  </button>

                  {expanded && (
                    <div id={panelId} className="grid gap-6 px-4 pb-5 pt-1 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:pl-[76px]">
                      <StageTrack status={r.status} className="md:col-span-2 lg:hidden" />
                      <ReferralTimeline r={r} actor="requester" otherName={proName} company={company} />
                      <div className="space-y-4">
                        {(relationship || r.policyAcknowledged) && (
                          <div className="flex flex-wrap gap-1.5">
                            {relationship && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[hsl(var(--surface-border))] px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                                <Users className="size-3" aria-hidden /> {relationship}
                              </span>
                            )}
                            {r.policyAcknowledged && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-success/30 px-2.5 py-0.5 text-xs font-medium text-success">
                                <ShieldCheck className="size-3" aria-hidden /> Policy read
                              </span>
                            )}
                          </div>
                        )}
                        <JobLink url={r.jobUrl} />
                        {r.jobRef && <p className="text-sm"><span className="text-muted-foreground">Job ID: </span><span className="break-all font-mono text-[13px]">{r.jobRef}</span></p>}
                        {r.jobDescription && (
                          <details className="group rounded-xl border border-border">
                            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
                              Job description
                              <span className="text-xs font-normal text-muted-foreground group-open:hidden">Show</span>
                              <span className="hidden text-xs font-normal text-muted-foreground group-open:inline">Hide</span>
                            </summary>
                            <p className="whitespace-pre-line break-words border-t border-border px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">{r.jobDescription}</p>
                          </details>
                        )}
                        {r.note && (
                          <div>
                            <p className="text-xs text-muted-foreground">Your note</p>
                            <p className="mt-1 text-sm leading-relaxed">{r.note}</p>
                          </div>
                        )}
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
                </li>
              )
            })}
          </ul>
        )}
      </section>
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
