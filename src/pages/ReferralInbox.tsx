import { useBusy } from '@/hooks/useBusy'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { CheckCheck, ChevronDown, FileCheck, FileText, Inbox, MessageSquare, Send, ShieldCheck, Users, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button, EmptyState, FilterBar, Modal, PageHeader, SkeletonRows, StatGrid, StatTile, StatusBadge, Surface } from '@/components/ds'
import { GAvatar, ReportDialog } from '@/components/ui-kit'
import CandidateCard from '@/components/CandidateCard'
import ResumePreview from '@/components/ResumePreview'
import { ReferralTimeline } from '@/components/referral/ReferralTimeline'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { type ReferralRequest, type ReferralStatus, getMessagesPath, REFERRAL_RELATIONSHIPS, DECLINE_REASONS } from '@/data/constants'
import { allowedActions } from '@/lib/referralFlow'
import { referralNextStep } from '@/lib/referralNextStep'
import { runCandidateScreening } from '@/lib/v2/api'
import { onReferralAccepted, onReferralRejected } from '@/lib/v2/behaviorScore'
import { cn } from '@/lib/utils'

type Tab = 'new' | 'accepted' | 'referral_submitted' | 'done' | 'all'

const TABS: { key: Tab; label: string; match: (s: ReferralStatus) => boolean }[] = [
  { key: 'new', label: 'New', match: (s) => s === 'requested' || s === 'under_review' },
  { key: 'accepted', label: 'To submit', match: (s) => s === 'accepted' },
  { key: 'referral_submitted', label: 'Submitted', match: (s) => s === 'referral_submitted' || s === 'application_submitted' },
  { key: 'done', label: 'Closed', match: (s) => s === 'closed' || s === 'declined' || s === 'withdrawn' || s === 'expired' },
  { key: 'all', label: 'All', match: () => true },
]

export default function ReferralInbox() {
  const { requests, setRequestStatus, submitReferral, referralAction, professionals, startConversation, role, loading } = useApp()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('new')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [resume, setResume] = useState<{ url: string; name: string } | null>(null)
  const [declining, setDeclining] = useState<ReferralRequest | null>(null)
  const [reason, setReason] = useState('')
  const [screening, setScreening] = useState<Record<string, { passed: boolean; summary: string } | 'loading'>>({})

  const me = professionals.find((p) => p.id === user?.id)
  const company = me?.company ?? ''
  const inbox = useMemo(() => requests.filter((r) => r.professionalId === user?.id), [requests, user?.id])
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

  const confirmDecline = async () => {
    const r = declining
    if (!r) return
    await withBusy(`${r.id}:decline`, async () => {
      if (!(await setRequestStatus(r.id, 'declined', reason || undefined))) return
      const label = reason ? DECLINE_REASONS.find((x) => x.value === reason)?.label : undefined
      toast.success(label ? `Declined · ${label}` : 'Request declined')
      onReferralRejected(r.id).catch(() => {})
      setDeclining(null)
      setReason('')
    })
  }

  const messaging = useBusy()
  const message = (r: ReferralRequest) => messaging.run(async () => {
    if (!r.requesterId) return
    const convId = await startConversation(r.requesterId)
    if (convId) navigate(`${getMessagesPath(role)}?conversation=${convId}`)
  }, r.id)

  return (
    <div className="space-y-8">
      <PageHeader title="Referral requests" description="Review candidates, then submit the ones you accept." />

      <StatGrid>
        <StatTile label="New" value={count(TABS[0].match)} icon={Inbox} />
        <StatTile label="To submit" value={count(TABS[1].match)} icon={CheckCheck} />
        <StatTile label="Submitted" value={count(TABS[2].match)} icon={Send} />
        <StatTile label="Declined" value={count((s) => s === 'declined')} icon={XCircle} />
      </StatGrid>

      <FilterBar
        search={q}
        onSearch={setQ}
        placeholder="Search by name, role or note"
        chips={TABS.map((t) => ({ key: t.key, label: t.label, active: tab === t.key, onToggle: () => setTab(t.key), count: count(t.match) }))}
        count={filtered.length}
        noun={['request', 'requests']}
        onClear={() => { setQ(''); setTab('all') }}
      />

      {loading ? (
        <Surface><SkeletonRows rows={5} /></Surface>
      ) : filtered.length === 0 ? (
        <Surface>
          <EmptyState
            icon={Inbox}
            title={q ? 'No matches' : tab === 'new' ? 'You’re all caught up' : `Nothing in ${current.label.toLowerCase()}`}
            description={q ? 'Try a different name or role.' : 'New requests from candidates show up here.'}
          />
        </Surface>
      ) : (
        <ul className="space-y-3">
          {filtered.map((r) => {
            const actions = allowedActions(r.status, 'professional')
            const expanded = open === r.id
            const relationship = r.relationshipType ? REFERRAL_RELATIONSHIPS.find((x) => x.value === r.relationshipType)?.label : undefined
            const scr = screening[r.id]
            const panelId = `inbox-${r.id}`
            return (
              <li key={r.id}>
                <Surface padding="none" className={cn('overflow-hidden transition-colors', expanded && 'border-primary/30')}>
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : r.id)}
                      aria-expanded={expanded}
                      aria-controls={panelId}
                      className="focus-ring -m-1 flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
                    >
                      <GAvatar name={r.student || '?'} userId={r.requesterId} className="size-10 text-xs" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{r.student || 'Candidate'}</span>
                          <StatusBadge status={r.status} size="sm" />
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">{r.role || 'Open role'} · {r.date}</span>
                        <span className="mt-1 block truncate text-xs text-muted-foreground/90">
                          {referralNextStep(r.status, 'professional', { name: r.student?.split(' ')[0], company })}
                        </span>
                      </span>
                      <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-base', expanded && 'rotate-180')} aria-hidden />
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
                          <Button size="sm" className="flex-1 sm:flex-none" loading={busy === `${r.id}:submit`} disabled={!!busy} onClick={() => submit(r)}>
                            <FileCheck className="size-3.5" aria-hidden /> Mark submitted
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {scr && (
                    <p className={cn('mx-4 mb-4 flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:mx-5', scr === 'loading' ? 'bg-muted text-muted-foreground' : scr.passed ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning')}>
                      <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
                      {scr === 'loading' ? 'Running screening…' : `Screening: ${scr.passed ? 'passed' : 'needs a look'}${scr.summary ? ` · ${scr.summary}` : ''}`}
                    </p>
                  )}

                  {expanded && (
                    <div id={panelId} className="grid gap-6 border-t border-[hsl(var(--surface-border))] p-4 sm:p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                      <div className="min-w-0 space-y-4">
                        <div className="flex flex-wrap gap-1.5">
                          {relationship && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                              <Users className="size-3" aria-hidden /> {relationship}
                            </span>
                          )}
                          {(r.status === 'requested' || r.status === 'under_review') && (
                            <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', r.policyAcknowledged ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning')}>
                              <ShieldCheck className="size-3" aria-hidden /> {r.policyAcknowledged ? 'Read your referral policy' : 'Hasn’t confirmed your policy'}
                            </span>
                          )}
                        </div>
                        {r.relationshipNote && <p className="text-sm text-muted-foreground">“{r.relationshipNote}”</p>}
                        {r.note && <p className="text-sm">“{r.note}”</p>}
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
                        <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Progress</h3>
                        <ReferralTimeline r={r} actor="professional" otherName={r.student} company={company} />
                      </div>
                    </div>
                  )}
                </Surface>
              </li>
            )
          })}
        </ul>
      )}

      {resume && <ResumePreview url={resume.url} fileName={resume.name} open onOpenChange={(o) => { if (!o) setResume(null) }} />}

      <Modal
        open={!!declining}
        onOpenChange={(o) => { if (!o) { setDeclining(null); setReason('') } }}
        title={`Decline ${declining?.student || 'this request'}?`}
        description="Pick a reason if you like. The candidate is told the request was declined."
        footer={
          <>
            <Button variant="secondary" onClick={() => { setDeclining(null); setReason('') }}>Cancel</Button>
            <Button variant="danger" loading={!!declining && busy === `${declining.id}:decline`} onClick={confirmDecline}>Decline</Button>
          </>
        }
      >
        <fieldset className="space-y-2">
          <legend className="sr-only">Reason</legend>
          {DECLINE_REASONS.map((x) => (
            <label key={x.value} className="flex cursor-pointer items-center gap-3 rounded-field border border-[hsl(var(--surface-border))] px-3 py-2.5 text-sm transition-colors hover:bg-[hsl(var(--surface-hover))] has-[:checked]:border-primary/50 has-[:checked]:bg-primary/5">
              <input type="radio" name="decline-reason" value={x.value} checked={reason === x.value} onChange={() => setReason(x.value)} className="accent-primary" />
              {x.label}
            </label>
          ))}
        </fieldset>
      </Modal>
    </div>
  )
}
