import { useBusy } from '@/hooks/useBusy'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ChevronDown, FileCheck, FileText, Inbox, MessageSquare, ShieldCheck, Users } from 'lucide-react'
import { toast } from 'sonner'
import { LIST_CARD, LIST_STACK, Button, EmptyState, FilterBar, SkeletonRows, StatusBadge } from '@/components/ds'
import { StageTrack } from '@/components/dashboard/parts'
import { GAvatar, ReportDialog } from '@/components/ui-kit'
import CandidateCard from '@/components/CandidateCard'
import ResumePreview from '@/components/ResumePreview'
import { ReferralTimeline } from '@/components/referral/ReferralTimeline'
import { useApp } from '@/context/AppContext'
import { DeclineDialog } from '@/components/DeclineDialog'
import { isAcceptedStatus, isReferredStatus, isWaitingStatus } from '@/lib/referralCounts'
import { useAuth } from '@/context/AuthContext'
import { type ReferralRequest, type ReferralStatus, REFERRAL_RELATIONSHIPS, DECLINE_REASONS } from '@/data/constants'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import { allowedActions } from '@/lib/referralFlow'
import { referralNextStep } from '@/lib/referralNextStep'
import { referralProgress } from '@/lib/referralStage'
import { runCandidateScreening } from '@/lib/v2/api'
import { onReferralAccepted, onReferralRejected } from '@/lib/v2/behaviorScore'
import { cn } from '@/lib/utils'
import { JobLink } from '@/components/JobLink'
import { RequestsTabs } from '@/components/RequestsTabs'

type Tab = 'new' | 'accepted' | 'referral_submitted' | 'done' | 'all'

const TABS: { key: Tab; label: string; match: (s: ReferralStatus) => boolean }[] = [
  { key: 'new', label: 'New', match: isWaitingStatus },
  { key: 'accepted', label: 'To submit', match: isAcceptedStatus },
  { key: 'referral_submitted', label: 'Submitted', match: isReferredStatus },
  { key: 'done', label: 'Closed', match: (s) => s === 'closed' || s === 'declined' || s === 'withdrawn' || s === 'expired' },
  { key: 'all', label: 'All', match: () => true },
]

export default function ReferralInbox() {
  const { requests, setRequestStatus, submitReferral, referralAction, professionals, startConversation, loading } = useApp()
  const messagesPath = useMessagesPath()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [picked, setTab] = useState<Tab | null>(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [resume, setResume] = useState<{ url: string; name: string } | null>(null)
  const [declining, setDeclining] = useState<ReferralRequest | null>(null)
  const [screening, setScreening] = useState<Record<string, { passed: boolean; summary: string } | 'loading'>>({})

  const me = professionals.find((p) => p.id === user?.id)
  const company = me?.company ?? ''
  const inbox = useMemo(() => requests.filter((r) => r.professionalId === user?.id), [requests, user?.id])
  const tab: Tab = picked ?? TABS.find((t) => inbox.some((r) => t.match(r.status)))?.key ?? 'new'
  const current = TABS.find((t) => t.key === tab)!
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return inbox.filter((r) => current.match(r.status) && (!needle || [r.student, r.role, r.note].join(' ').toLowerCase().includes(needle)))
  }, [inbox, current, q])
  const count = (m: (s: ReferralStatus) => boolean) => inbox.filter((r) => m(r.status)).length

  const withBusy = async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    try {
      await fn()
    } finally {
      setBusy(null)
    }
  }

  const accept = (r: ReferralRequest) => withBusy(`${r.id}:accept`, async () => {
    if (!(await setRequestStatus(r.id, 'accepted'))) return
    toast.success(`Accepted ${r.student || 'the request'}. They’ll be notified.`)
    onReferralAccepted(r.id).catch(() => {})
    if (!r.requesterId) return
    setScreening((s) => ({ ...s, [r.id]: 'loading' }))
    try {
      const res = await runCandidateScreening(r.requesterId, r.id)
      setScreening((s) => ({ ...s, [r.id]: { passed: res.all_passed, summary: res.summary } }))
    } catch {
      setScreening((s) => {
        const next = { ...s }
        delete next[r.id]
        return next
      })
    }
  })

  const review = (r: ReferralRequest) => withBusy(`${r.id}:review`, async () => {
    if (await referralAction(r.id, 'review')) toast.success('Marked as in review. The candidate was notified.')
  })

  const submit = (r: ReferralRequest) => withBusy(`${r.id}:submit`, async () => {
    if (await submitReferral(r.id)) toast.success(`Referral submitted for ${r.student || 'the candidate'}`)
  })

  const confirmDecline = async (reason: string | undefined) => {
    const r = declining
    if (!r) return
    await withBusy(`${r.id}:decline`, async () => {
      if (!(await setRequestStatus(r.id, 'declined', reason))) return
      const label = reason ? DECLINE_REASONS.find((x) => x.value === reason)?.label : undefined
      toast.success(label ? `Declined · ${label}` : 'Request declined')
      onReferralRejected(r.id).catch(() => {})
      setDeclining(null)
    })
  }

  const messaging = useBusy()
  const message = (r: ReferralRequest) => messaging.run(async () => {
    if (!r.requesterId) return
    const convId = await startConversation(r.requesterId)
    if (convId) navigate(`${messagesPath}?conversation=${convId}`)
  }, r.id)

  return (
    <div className="w-full space-y-6">
      <RequestsTabs active="received" />
      <header>
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight sm:text-[25px] [.mobile-shell_&]:sr-only">Referral requests</h1>
        <p className="mt-1.5 [.mobile-shell_&]:mt-0 text-sm text-muted-foreground">Review candidates, then submit the ones you accept.</p>
      </header>

      <FilterBar
        search={q}
        onSearch={setQ}
        placeholder="Search by name, role or note"
        chips={TABS.map((t) => ({ key: t.key, label: t.label, active: tab === t.key, onToggle: () => setTab(t.key), count: count(t.match) }))}
        count={filtered.length}
        noun={['request', 'requests']}
        onClear={() => { setQ(''); setTab('all') }}
      />

      <section className={cn((loading || filtered.length === 0) && 'overflow-hidden rounded-lg border border-[hsl(var(--surface-border))] bg-card')}>
        {loading ? (
          <div className="p-5"><SkeletonRows rows={5} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={q ? 'No matches' : tab === 'new' ? 'You’re all caught up' : `Nothing in ${current.label.toLowerCase()}`}
            description={q ? 'Try a different name or role.' : 'New requests from candidates show up here.'}
          />
        ) : (
          <ul className={LIST_STACK}>
            {filtered.map((r) => {
              const actions = allowedActions(r.status, 'professional')
              const expanded = open === r.id
              const relationship = r.relationshipType ? REFERRAL_RELATIONSHIPS.find((x) => x.value === r.relationshipType)?.label : undefined
              const scr = screening[r.id]
              const panelId = `inbox-${r.id}`
              return (
                <li key={r.id} className={cn(LIST_CARD, expanded && 'bg-[hsl(var(--surface-hover))]/40')}>
                  <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : r.id)}
                      aria-expanded={expanded}
                      aria-controls={panelId}
                      className="focus-ring -m-1 flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
                    >
                      <GAvatar name={r.student || '?'} userId={r.requesterId} className="size-10 self-start text-xs sm:self-center" />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-sm font-semibold sm:truncate">{r.student || 'Candidate'}</span>
                        <span className="mt-0.5 block text-[13px] text-muted-foreground sm:truncate">{r.role || 'Open role'} · {r.date}</span>
                        <span className="mt-1 block text-[13px] text-muted-foreground sm:truncate">
                          {referralNextStep(r.status, 'professional', { name: r.student?.split(' ')[0], company })}
                        </span>
                        <span className="mt-2 block sm:hidden"><StatusBadge status={r.status} /></span>
                      </span>
                      <StageTrack status={r.status} className="hidden w-[280px] shrink-0 xl:block" />
                      <span className={cn('hidden shrink-0 sm:block', !referralProgress(r.status).ended && r.status !== 'closed' && 'xl:hidden')}><StatusBadge status={r.status} /></span>
                      <ChevronDown className={cn('size-4 shrink-0 self-start text-muted-foreground sm:self-center transition-transform duration-base', expanded && 'rotate-180')} aria-hidden />
                    </button>
                    {(actions.includes('accept') || actions.includes('submit')) && (
                      <div className="flex gap-2 sm:shrink-0">
                        {actions.includes('accept') && (
                          <>
                            <Button size="sm" className="flex-1 sm:flex-none" loading={busy === `${r.id}:accept`} disabled={!!busy} onClick={() => accept(r)}>Accept</Button>
                            <Button size="sm" variant="secondary" className="flex-1 sm:flex-none" disabled={!!busy} onClick={() => setDeclining(r)}>Decline</Button>
                          </>
                        )}
                        {actions.includes('submit') && (
                          <Button size="sm" variant="secondary" className="flex-1 sm:flex-none" loading={busy === `${r.id}:submit`} disabled={!!busy} onClick={() => submit(r)}>
                            <FileCheck className="size-3.5" aria-hidden /> Mark submitted
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {scr && (
                    <p className={cn('mx-4 mb-4 flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs sm:mx-6', scr === 'loading' ? 'border-[hsl(var(--surface-border))] text-muted-foreground' : scr.passed ? 'border-success/30 text-success' : 'border-warning/40 text-warning')}>
                      <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
                      {scr === 'loading' ? 'Running screening…' : `Screening: ${scr.passed ? 'passed' : 'needs a look'}${scr.summary ? ` · ${scr.summary}` : ''}`}
                    </p>
                  )}

                  {expanded && (
                    <div id={panelId} className="grid gap-6 px-4 pb-5 pt-1 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:pl-[76px]">
                      <div className="min-w-0 space-y-4">
                        <StageTrack status={r.status} className="xl:hidden" />
                        {(relationship || r.status === 'requested' || r.status === 'under_review') && (
                          <div className="flex flex-wrap gap-1.5">
                            {relationship && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[hsl(var(--surface-border))] px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                                <Users className="size-3" aria-hidden /> {relationship}
                              </span>
                            )}
                            {(r.status === 'requested' || r.status === 'under_review') && (
                              <span className={cn('inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-medium', r.policyAcknowledged ? 'border-success/30 text-success' : 'border-warning/40 text-warning')}>
                                <ShieldCheck className="size-3" aria-hidden /> {r.policyAcknowledged ? 'Read your referral policy' : 'Hasn’t confirmed your policy'}
                              </span>
                            )}
                          </div>
                        )}
                        {r.relationshipNote && (
                          <div>
                            <p className="text-xs text-muted-foreground">How they know you</p>
                            <p className="mt-1 text-sm leading-relaxed">{r.relationshipNote}</p>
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
                            <p className="text-xs text-muted-foreground">Their note</p>
                            <p className="mt-1 text-sm leading-relaxed">{r.note}</p>
                          </div>
                        )}
                        <CandidateCard request={r} />
                        <div className="flex flex-wrap gap-2">
                          {actions.includes('review') && (
                            <Button size="sm" variant="secondary" loading={busy === `${r.id}:review`} disabled={!!busy} onClick={() => review(r)}>Mark in review</Button>
                          )}
                          <Button size="sm" variant="secondary" loading={messaging.busyKey === r.id} disabled={!r.requesterId || messaging.busy} onClick={() => message(r)}>
                            <MessageSquare className="size-3.5" aria-hidden /> Message
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={!r.studentResumeUrl}
                            onClick={() => r.studentResumeUrl && setResume({ url: r.studentResumeUrl, name: `${r.student || 'candidate'}_resume.pdf` })}
                          >
                            <FileText className="size-3.5" aria-hidden /> {r.studentResumeUrl ? 'Resume' : 'No resume'}
                          </Button>
                          {r.requesterId && <ReportDialog targetUserId={r.requesterId} targetUserName={r.student} />}
                        </div>
                      </div>
                      <div>
                        <h3 className="mb-3 text-[13px] font-semibold">Progress</h3>
                        <ReferralTimeline r={r} actor="professional" otherName={r.student} company={company} />
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {resume && <ResumePreview url={resume.url} fileName={resume.name} open onOpenChange={(o) => { if (!o) setResume(null) }} />}

      <DeclineDialog
        open={!!declining}
        name={declining?.student}
        busy={!!declining && busy === `${declining.id}:decline`}
        onCancel={() => setDeclining(null)}
        onConfirm={confirmDecline}
      />
    </div>
  )
}
