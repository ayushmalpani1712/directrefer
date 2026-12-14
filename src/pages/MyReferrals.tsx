import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { motion } from 'framer-motion'
import { CheckCircle2, Clock, Download, FileText, MessageSquare, Send, ShieldCheck, Users, XCircle, FileCheck, Ban, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CompanyChip, EmptyState, GAvatar, SectionHeader, StatCard, StatusBadge } from '@/components/ui-kit'
import { LinkedInShareButton } from '@/components/LinkedInShareButton'
import { ReferralIllustration } from '@/components/illustrations'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { type ReferralStatus, PIPELINE_STAGES, type PipelineStage, getMessagesPath, profileUrl, REFERRAL_RELATIONSHIPS } from '@/data/constants'
import { cn } from '@/lib/utils'
import { exportReferralsCSV } from '@/lib/export'
import { toast } from 'sonner'
import { ListSkeleton } from '@/components/ui/skeleton'

const STAGES: { key: ReferralStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'requested', label: 'Requested' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'referral_submitted', label: 'Submitted' },
  { key: 'declined', label: 'Declined' },
  { key: 'closed', label: 'Closed' },
]

const EMPTY_PHRASE: Record<string, string> = {
  requested: 'pending',
  accepted: 'accepted',
  referral_submitted: 'submitted',
  declined: 'declined',
  closed: 'closed',
}

const STAGE_ICONS: Record<PipelineStage, typeof Send> = {
  requested: Send,
  under_review: Clock,
  accepted: CheckCircle2,
  referral_submitted: FileCheck,
  application_submitted: FileText,
  closed: CheckCircle2,
}

const STAGE_COLORS: Record<PipelineStage, string> = {
  requested: 'text-blue-500',
  under_review: 'text-amber-500',
  accepted: 'text-emerald-500',
  referral_submitted: 'text-violet-500',
  application_submitted: 'text-cyan-500',
  closed: 'text-slate-500',
}

function PipelineTracker({ stage, status }: { stage: PipelineStage; status: ReferralStatus }) {
  const currentIdx = PIPELINE_STAGES.findIndex((s) => s.key === stage)
  const isDeclined = status === 'declined'

  return (
    <div className="mt-5">
      {isDeclined ? (
        <div className="flex items-center gap-2.5 rounded-xl bg-rose-500/5 p-3.5 text-sm text-rose-600 dark:text-rose-400">
          <XCircle className="h-4 w-4 shrink-0" />
          <span className="font-medium">Request declined</span>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Referral Progress</span>
            <span className="text-xs font-medium text-primary">{currentIdx + 1} of {PIPELINE_STAGES.length}</span>
          </div>
          <div className="relative flex items-start">
            {PIPELINE_STAGES.map((s, j) => {
              const Icon = STAGE_ICONS[s.key]
              const isComplete = j < currentIdx
              const isCurrent = j === currentIdx
              const isFuture = j > currentIdx
              return (
                <div key={s.key} className="flex flex-1 items-start last:flex-none">
                  <div className="flex flex-col items-center gap-1.5">
                    <motion.div
                      className={cn(
                        'relative flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors',
                        isComplete && 'border-emerald-500 bg-emerald-500 text-white',
                        isCurrent && 'border-primary bg-primary/10 text-primary',
                        isFuture && 'border-border bg-background text-muted-foreground/40',
                      )}
                      animate={isCurrent ? { scale: [1, 1.1, 1] } : {}}
                      transition={isCurrent ? { repeat: Infinity, duration: 2, ease: 'easeInOut' } : {}}
                    >
                      {isComplete ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Icon className={cn('h-4 w-4', isCurrent && STAGE_COLORS[s.key])} />
                      )}
                      {isCurrent && (
                        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary animate-pulse" />
                      )}
                    </motion.div>
                    <span className={cn(
                      'text-center text-xs sm:text-[11px] font-medium leading-tight max-w-[60px] sm:max-w-[70px] whitespace-normal',
                      isComplete && 'text-emerald-600 dark:text-emerald-400',
                      isCurrent && 'text-primary font-semibold',
                      isFuture && 'text-muted-foreground/50',
                    )}>
                      {s.label}
                    </span>
                  </div>
                  {j < PIPELINE_STAGES.length - 1 && (
                    <div className="mx-1.5 mt-4 h-0.5 flex-1 rounded-full overflow-hidden bg-border">
                      <motion.div
                        className={cn('h-full rounded-full', isComplete ? 'bg-emerald-500' : isCurrent ? 'bg-primary/40' : 'bg-transparent')}
                        initial={{ width: '0%' }}
                        animate={{ width: isComplete ? '100%' : isCurrent ? '50%' : '0%' }}
                        transition={{ duration: 0.6, delay: j * 0.1 }}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

export default function MyReferrals() {
  const { requests, professionals, loading, startConversation, cancelReferral, updateApplicationStatus, role } = useApp()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'all' | ReferralStatus>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const run = async (id: string, action: () => Promise<boolean>, success: string) => {
    setBusyId(id)
    try {
      if (await action()) toast.success(success)
    } finally {
      setBusyId(null)
    }
  }
  const mine = requests.filter((r) => r.requesterId === user?.id)
  const filtered = useMemo(() => (tab === 'all' ? mine : mine.filter((r) => r.status === tab)), [mine, tab])

  if (loading) return <ListSkeleton count={5} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeader title="My Referrals" subtitle="Track every referral from request to close" />
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => { exportReferralsCSV(mine); toast.success('Referrals exported as CSV') }}>
            <Download className="mr-1.5 h-4 w-4" /> Export CSV
          </Button>
          <Button className="rounded-full bg-primary " asChild>
            <Link to="/job-seeker/professionals"><Send className="mr-1.5 h-4 w-4" /> New request</Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <StatCard icon={Send} label="Total sent" value={mine.length} />
        <StatCard icon={CheckCircle2} label="Accepted" value={mine.filter((r) => r.status === 'accepted').length} />
        <StatCard icon={Clock} label="Awaiting reply" value={mine.filter((r) => r.status === 'requested' || r.status === 'under_review').length} />
        <StatCard icon={FileCheck} label="Submitted" value={mine.filter((r) => r.status === 'referral_submitted').length} />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="h-auto flex-wrap">
          {STAGES.map((s) => (
            <TabsTrigger key={s.key} value={s.key} className="gap-1.5">
              {s.label}
              <span className="rounded-full bg-muted px-1.5 text-xs font-semibold text-muted-foreground">
                {s.key === 'all' ? mine.length : mine.filter((r) => r.status === s.key).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <EmptyState
          illustration={<ReferralIllustration />}
          title={tab === 'all' ? "No referrals yet" : `No ${EMPTY_PHRASE[tab] ?? tab} requests`}
          description={tab === 'all'
            ? "Referrals are your gateway to dream roles. Send your first request to a verified professional and get one step closer to your next opportunity."
            : `No ${EMPTY_PHRASE[tab] ?? tab} requests right now. Check back later or browse professionals to send a new request.`}
          primaryCtaLabel="Send your first referral request"
          primaryCtaHref="/job-seeker/professionals"
          secondaryCtaLabel="Learn how referrals work"
          onSecondaryCtaClick={() => window.open('/help', '_blank', 'noopener,noreferrer')}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((r, i) => {
            const p = professionals.find((x) => x.id === r.professionalId)
            const proName = p?.name ?? 'Professional'
            const proCompany = p?.company ?? ''
            const identity = (
              <>
                <GAvatar name={proName} color={p?.gradient} className="h-12 w-12 text-sm" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold group-hover:text-primary transition-colors">{r.role}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    {p && <CompanyChip name={p.company} className="h-4.5 w-4.5 text-[8px]" />}
                    {p ? `${p.company} · via ${p.name} · ${r.date}` : `Professional unavailable · ${r.date}`}
                  </div>
                  {r.relationshipType && (
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                        <Users className="h-2.5 w-2.5" /> {REFERRAL_RELATIONSHIPS.find((rel) => rel.value === r.relationshipType)?.label}
                      </span>
                      {r.policyAcknowledged && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <ShieldCheck className="h-2.5 w-2.5" /> Acknowledged
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </>
            )
            return (
              <motion.div key={r.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card className="transition-colors hover:border-primary/20">
                  <CardContent className="p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      {p ? (
                        <Link to={profileUrl('professional', p.id, p.slug)} className="flex min-w-0 flex-1 items-center gap-3.5 group">{identity}</Link>
                      ) : (
                        <div className="flex min-w-0 flex-1 items-center gap-3.5" aria-label="Professional profile unavailable">{identity}</div>
                      )}
                      <div className="flex items-center gap-2">
                        <StatusBadge status={r.status} />
                        {r.status === 'accepted' && (
                          <LinkedInShareButton role={r.role} company={proCompany} professionalName={proName} size="sm" showCopy={false} />
                        )}
                        {r.status === 'referral_submitted' && (
                          <Button size="sm" className="rounded-full bg-cyan-600 hover:bg-cyan-700" disabled={busyId === r.id} onClick={() => run(r.id, () => updateApplicationStatus(r.id, 'application_submitted'), 'Marked as applied')}>
                            {busyId === r.id ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />} I applied
                          </Button>
                        )}
                        {(r.status === 'requested' || r.status === 'under_review') && (
                          <Button variant="outline" size="sm" className="rounded-full text-rose-500 hover:text-rose-600 hover:bg-rose-500/10" disabled={busyId === r.id} onClick={() => run(r.id, () => cancelReferral(r.id), 'Request withdrawn')}>
                            {busyId === r.id ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Ban className="mr-1.5 h-3.5 w-3.5" />} {busyId === r.id ? 'Withdrawing…' : 'Withdraw'}
                          </Button>
                        )}
                        <Button variant="outline" size="sm" className="rounded-full" onClick={async () => { const convId = await startConversation(r.professionalId); if (convId) navigate(`${getMessagesPath(role)}?conversation=${convId}`) }}><MessageSquare className="mr-1.5 h-3.5 w-3.5" /> Message</Button>
                      </div>
                    </div>

                    <PipelineTracker stage={r.pipelineStage} status={r.status} />
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
