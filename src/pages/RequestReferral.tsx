import { Button } from '@/components/ds'
import { useEffect, useMemo, useRef, useState } from 'react'
import { profileLink } from '@/lib/safeHref'
import { replyPromise } from '@/lib/proStats'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft, ArrowRight, Info, Check, CheckCircle2, Circle, Clock, FileText, FileUp, Github, Globe, Briefcase, Linkedin, Loader2,
  MessageSquare, PartyPopper, Save, Search, Send, ShieldCheck, Sparkles, User, UserX, Users, Handshake,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePlatformFlags } from '@/hooks/usePlatformFlags'
import { actionBlocked, PAUSED_COPY } from '@/lib/platformFlags'
import { PausedNotice } from '@/components/system/PausedNotice'
import { checkRateLimit, checkServerRateLimit } from '@/lib/rateLimit'
import { logAndCheckActivity } from '@/lib/suspiciousActivity'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import { Chip, CompanyChip, EmptyState, GAvatar } from '@/components/ui-kit'
import { LinkedInShareButton } from '@/components/LinkedInShareButton'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { usePageLoading } from '@/hooks/usePageLoading'
import { type Professional, type RelationshipType, REFERRAL_RELATIONSHIPS, POLICY_ACKNOWLEDGMENT } from '@/data/constants'
import { uploadResume } from '@/lib/db'
import { cn } from '@/lib/utils'
import { JOB_LINK_MAX_LENGTH, companyMatchesJobLink, jobLinkHost, looksLikeJobLink, parseJobLink } from '@/lib/jobLink'
import { JobLink } from '@/components/JobLink'
import { JOB_REF_MAX_LENGTH, parseJobRef } from '@/lib/jobRef'
import { ListSkeleton } from '@/components/ui/skeleton'
import { TrustLabel } from '@/components/TrustLabel'
import { canTakeRequest, slotsLeft } from '@/lib/professionalRules'
import { linksToSave } from '@/lib/linkSync'
import { draftReferralNote } from '@/lib/referralNoteDraft'
import { clearRequestDraft, readRequestDraft, writeRequestDraft } from '@/lib/requestDraft'
import { activeBucket, activeLabel, activeRank } from '@/lib/lastActive'
import { JOB_DESCRIPTION_MAX_LENGTH, REFERRAL_NEED_LABEL, hasJobPointer, missingNeeds, needMet, parseJobDescription } from '@/lib/referralNeeds'

const STEPS = [
  { id: 1, label: 'Person', icon: User },
  { id: 2, label: 'Job', icon: Briefcase },
  { id: 3, label: 'Connection', icon: Users },
  { id: 4, label: 'Resume', icon: FileUp },
  { id: 5, label: 'Message', icon: MessageSquare },
  { id: 6, label: 'Review', icon: CheckCircle2 },
  { id: 7, label: 'Done', icon: PartyPopper },
]

const MAX_ACTIVE_REQUESTS = 5

interface Draft {
  professionalId: string
  relationshipType: RelationshipType | ''
  relationshipNote: string
  policyAcknowledged: boolean
  resumeName: string
  resumeUrl: string
  portfolioUrl: string
  linkedinUrl: string
  githubUrl: string
  message: string
  role: string
  jobLink: string
  jobRef: string
  jobDescription: string
  noOpening: boolean
  noticePeriod: string
}

const roleAt = (p: Professional) => {
  const r = p.openPositions[0] || p.designation
  if (r && p.company) return `the ${r} role at ${p.company}`
  if (r) return `the ${r} role`
  return p.company ? `a role at ${p.company}` : 'a role at your company'
}

const DEFAULT_MSG = (p?: Professional, s?: { name: string }) =>
  p ? `Hi ${p.name.split(' ')[0]}, I'm ${s?.name || 'a user'} — I'm very interested in ${roleAt(p)}. I'd be grateful for a referral and happy to share my resume and any additional information you need.` : ''

export default function RequestReferral() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { addRequest, updateStudent, setStudentResume, visibleProfessionals: professionals, student, requests, canSendReferral, nextReferralReset, role } = useApp()
  const requestsPaused = actionBlocked(usePlatformFlags(), 'referralRequests', role)
  useEffect(() => {
    document.documentElement.setAttribute('data-action-bar', '')
    return () => document.documentElement.removeAttribute('data-action-bar')
  }, [])
  const { user } = useAuth()
  const loading = usePageLoading(350)
  const [restored] = useState(() => readRequestDraft<Draft>(user?.id, id))
  const [step, setStep] = useState(restored?.step ?? (id ? 2 : 1))
  const [draft, setDraft] = useState<Draft>(() => restored ? restored.draft : {
    professionalId: id ?? '',
    relationshipType: '',
    relationshipNote: '',
    policyAcknowledged: false,
    resumeName: student.resumeFile?.name ?? '', resumeUrl: student.resumeFile?.url ?? '',
    portfolioUrl: student.links.website || '',
    linkedinUrl: student.links.linkedin || '',
    githubUrl: student.links.github || '',
    message: '', role: searchParams.get('role')?.trim() ?? '', jobLink: parseJobLink(searchParams.get('jobLink') ?? '').url ?? '', jobRef: '',
    jobDescription: '', noOpening: false, noticePeriod: student.noticePeriod ?? '',
  })
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const userId = user?.id
  const [sending, setSending] = useState(false)
  const submittingRef = useRef(false)
  const [, setUploading] = useState(false)
  const [q, setQ] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (step >= 7) return
    const t = setTimeout(() => {
      if (!userId) return
      if (draft.professionalId || draft.message || draft.role || draft.jobLink || draft.jobRef || draft.jobDescription) {
        writeRequestDraft(userId, id, { step, draft })
        setSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
      }
    }, 600)
    return () => clearTimeout(t)
  }, [draft, step, userId, id])

  const pastedLink = useMemo(() => (looksLikeJobLink(q) ? parseJobLink(q).url : null), [q])

  const linkMatches = useMemo(
    () => (pastedLink ? professionals.filter((p) => canTakeRequest(p) && companyMatchesJobLink(p.company, pastedLink)) : []),
    [pastedLink, professionals],
  )

  const filtered = useMemo(
    () => pastedLink
      ? (linkMatches.length > 0 ? linkMatches : professionals.filter((p) => canTakeRequest(p)))
      : professionals.filter((p) => canTakeRequest(p) && [p.name, p.company, p.designation].join(' ').toLowerCase().includes(q.toLowerCase())),
    [q, professionals, pastedLink, linkMatches],
  )
  const ordered = useMemo(() => [...filtered].sort((a, b) => activeRank(b.lastActiveDays) - activeRank(a.lastActiveDays)), [filtered])

  useEffect(() => {
    if (pastedLink) setDraft((d) => (d.jobLink === pastedLink ? d : { ...d, jobLink: pastedLink }))
  }, [pastedLink])

  useEffect(() => {
    const { linkedin, github, website } = student.links
    setDraft((d) => ({
      ...d,
      linkedinUrl: d.linkedinUrl || linkedin || '',
      githubUrl: d.githubUrl || github || '',
      portfolioUrl: d.portfolioUrl || website || '',
    }))
  }, [student.links])

  useEffect(() => {
    const notice = student.noticePeriod
    if (notice) setDraft((d) => (d.noticePeriod ? d : { ...d, noticePeriod: notice }))
  }, [student.noticePeriod])

  useEffect(() => {
    const file = student.resumeFile
    if (file?.name) setDraft((d) => (d.resumeName ? d : { ...d, resumeName: file.name, resumeUrl: file.url ?? '' }))
  }, [student.resumeFile])

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Please upload your resume as a PDF.')
      e.target.value = ''
      return
    }
    setUploading(true)
    try {
      const result = await uploadResume(user.id, file)
      if (result) {
        setDraft((d) => ({ ...d, resumeName: result.name, resumeUrl: result.url }))
        const sizeKB = result.size / 1024
        setStudentResume({ name: result.name, size: sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${Math.round(sizeKB)} KB`, date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), url: result.url })
      } else {
        toast.error('Failed to upload resume. Please try again.')
      }
    } catch {
      toast.error('Failed to upload resume. Please try again.')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  if (loading) {
    return <ListSkeleton count={3} />
  }

  const pro = professionals.find((p) => p.id === draft.professionalId)

  const proTrustTier = pro?.trustTier as 'verified' | 'provisional' | 'unverified' | undefined
  const isUnverified = proTrustTier === 'unverified'
  const isProvisional = proTrustTier === 'provisional'

  if (id && !loading && !pro) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <EmptyState icon={UserX} title="Professional not found" description="This referral link may be outdated or the professional may have removed their profile." />
      </div>
    )
  }

  const jobLink = parseJobLink(draft.jobLink)
  const jobRef = parseJobRef(draft.jobRef)
  const jobDescription = parseJobDescription(draft.jobDescription)
  const firstName = pro?.name?.split(' ')[0] ?? 'They'
  const needs = pro?.referralNeeds ?? []
  const needsInput = { jobLink: jobLink.url, jobRef: jobRef.ref, jobDescription: jobDescription.text, linkedin: draft.linkedinUrl, noticePeriod: draft.noticePeriod }
  const jobNeeds = needs.filter((n) => n === 'job_link' || n === 'job_id' || n === 'job_description')
  const profileNeeds = needs.filter((n) => n === 'linkedin' || n === 'notice_period')
  const mustPointAtJob = jobNeeds.includes('job_link') || jobNeeds.includes('job_id')
  const noOpening = draft.noOpening && !mustPointAtJob
  const jobStepReady = !!pro && canTakeRequest(pro)
    && draft.role.trim().length > 1
    && !jobLink.error && !jobRef.error && !jobDescription.error
    && missingNeeds(jobNeeds, needsInput).length === 0
    && (noOpening || hasJobPointer(needsInput))

  const canNext =
    step === 1 ? !!pro && canTakeRequest(pro)
    : step === 2 ? jobStepReady
    : step === 3 ? !!draft.relationshipType && draft.policyAcknowledged
    : step === 4 ? !!draft.resumeName && missingNeeds(profileNeeds, needsInput).length === 0
    : step === 5 ? draft.message.trim().length >= 40
    : true

  const fillDraftNote = () => {
    const before = draft.message
    const message = draftReferralNote({
      name: student.name,
      professionalName: pro?.name,
      company: pro?.company,
      role: draft.role || pro?.openPositions[0],
      headline: student.headline,
      skills: student.skills,
      experience: student.experience,
      education: student.education,
      whyFit: student.whyFit,
      noticePeriod: student.noticePeriod,
      preferredRoles: student.preferredRoles,
    })
    setDraft((d) => ({ ...d, message }))
    if (before.trim() && before !== message) {
      toast.success('Draft written', { action: { label: 'Undo', onClick: () => setDraft((d) => ({ ...d, message: before })) } })
    }
  }

  const next = () => {
    if (step === 5 && draft.message.trim().length < 40) {
      toast.error('Please write at least 40 characters. A personal note helps the professional decide.')
      return
    }
    if (step === 6) {
      submit()
      return
    }
    setStep((s) => Math.min(7, s + 1))
  }

  const submit = async () => {
    if (requestsPaused) { toast.error(PAUSED_COPY.referralRequests); return }
    if (submittingRef.current) return
    submittingRef.current = true
    setSending(true)
    try {
      if (!canSendReferral) {
        toast.error(`You've reached today's request limit. You can send more ${nextReferralReset === 'Now' ? 'shortly' : `in ${nextReferralReset}`}.`)
        return
      }
      if (!checkRateLimit('referral-request', 5, 60_000)) {
        toast.error('Too many requests. Wait a minute and try again.')
        return
      }
      if (!await checkServerRateLimit('referral_request', 5, 60)) {
        toast.error('Too many requests. Wait a minute and try again.')
        return
      }
      const activeCount = requests?.filter((r) => r.requesterId === user?.id && (r.status === 'requested' || r.status === 'under_review')).length ?? 0
      if (activeCount >= MAX_ACTIVE_REQUESTS) {
        toast.error(`You have ${activeCount} pending requests. A slot opens when one is answered or you withdraw one.`)
        return
      }
      const snapshotParts: string[] = []
      const notice = draft.noticePeriod.trim() || student.noticePeriod
      if (notice) snapshotParts.push(`Notice: ${notice}`)
      if (student.workPreference) snapshotParts.push(`Work: ${student.workPreference}`)
      if (student.whyFit) snapshotParts.push(`Why fit: ${student.whyFit}`)
      const structuredNote = snapshotParts.length > 0
        ? `${draft.message}\n\n— Candidate snapshot —\n${snapshotParts.join('\n')}`
        : draft.message
      const saved = await addRequest({
        id: `r${Date.now()}`,
        student: student.name,
        requesterId: user?.id,
        studentEmail: user?.email,
        professionalId: draft.professionalId,
        role: draft.role.trim() || pro?.openPositions[0] || 'Open role',
        jobUrl: jobLink.url ?? undefined,
        jobRef: jobRef.ref ?? undefined,
        jobDescription: jobDescription.text ?? undefined,
        status: 'requested',
        pipelineStage: 'requested',
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        note: structuredNote,
        progress: 15,
        relationshipType: draft.relationshipType as RelationshipType || undefined,
        relationshipNote: draft.relationshipNote || undefined,
        policyAcknowledged: draft.policyAcknowledged,
      })
      if (!saved.ok) {
        toast.error(saved.message || 'Your request wasn’t sent. Check your connection and try again.')
        return
      }
      const links = linksToSave({ linkedin: draft.linkedinUrl, github: draft.githubUrl, website: draft.portfolioUrl }, { linkedin: student.links.linkedin || '', github: student.links.github || '', website: student.links.website || '' })
      if (links) void updateStudent({ links: { ...student.links, ...links } }).catch(() => undefined)
      if (draft.noticePeriod.trim() && draft.noticePeriod.trim() !== (student.noticePeriod ?? '')) void updateStudent({ noticePeriod: draft.noticePeriod.trim() }).catch(() => undefined)
      clearRequestDraft(userId, id)
      setStep(7)
      toast.success(`Referral request sent to ${pro?.name ?? 'professional'} for ${draft.role || pro?.openPositions[0] || 'Open role'}`)
      void logAndCheckActivity('mass_referral', { professionalId: draft.professionalId })
        .then(({ blocked }) => {
          if (blocked) toast.warning('Unusual request volume detected on your account. Please slow down.')
        })
    } catch {
      toast.error('Your request wasn’t sent. Check your connection and try again.')
    } finally {
      submittingRef.current = false
      setSending(false)
    }
  }

  const pct = Math.round(((step - 1) / (STEPS.length - 1)) * 100)

  return (
    <div className={cn('mx-auto max-w-3xl space-y-6', step < 7 && 'pb-24 md:pb-0')}>
      <h1 className="sr-only">Request a referral</h1>
      {requestsPaused && <PausedNotice action="referralRequests" />}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" onClick={() => (step > 1 && step < 7 ? setStep(step - 1) : navigate(-1))}>
          <ArrowLeft className="mr-1.5 h-4 w-4" /> {step > 1 && step < 7 ? 'Previous step' : 'Back'}
        </Button>
        {savedAt && step < 7 && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Save className="h-3.5 w-3.5 text-success" /> Draft saved<span className="hidden sm:inline"> {savedAt}</span></span>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-all sm:h-9 sm:w-9',
                    step > s.id ? 'border-primary bg-primary text-primary-foreground'
                    : step === s.id ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground',
                  )}
                >
                  {step > s.id ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
                </div>
                <span className={cn('hidden text-xs font-medium sm:block', step >= s.id ? 'text-primary' : 'text-muted-foreground')}>{s.label}</span>
              </div>
              {i < STEPS.length - 1 && <div className={cn('mx-1 h-0.5 flex-1 rounded-full sm:mx-2', step > s.id ? 'bg-primary' : 'bg-border')} />}
            </div>
          ))}
        </div>
        <Progress value={pct} className="mt-4 h-1.5" />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.25 }}
        >
          {step === 1 && (
            <Card className="">
              <CardContent className="p-4 sm:p-6">
                <h2 className="font-display text-lg font-bold sm:text-xl">Who would you like a referral from?</h2>
                <p className="mt-1 text-sm text-muted-foreground">Pick someone who works at the company you want to join.</p>
                {isUnverified && (
                  <div className="mt-4 flex items-start gap-3 rounded-xl border border-border/60 bg-muted/40 p-4">
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                    <div>
                      <div className="text-sm font-semibold">Self-declared professional</div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Trust label: self-declared — this professional hasn’t built a trust score yet. You can still send a request.</p>
                    </div>
                  </div>
                )}
                {isProvisional && !isUnverified && (
                  <div className="mt-4 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <div>
                      <div className="text-sm font-semibold text-primary">Provisional professional</div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">This professional is still building their trust score. Their response rate and referral quality may vary.</p>
                    </div>
                  </div>
                )}
                <div className="relative mt-4">
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or company, or paste a job link" aria-label="Search by name or company, or paste a job link" aria-describedby={pastedLink ? 'job-link-search-note' : undefined} className="h-12 rounded-xl pl-10" />
                </div>
                {pastedLink && (
                  <p id="job-link-search-note" role="status" className="mt-3 text-xs text-muted-foreground">
                    {linkMatches.length > 0
                      ? `Showing people who match ${jobLinkHost(pastedLink)}. Your link is added to the request.`
                      : `Nobody matching ${jobLinkHost(pastedLink)} is here yet, so everyone open to referrals is shown. Your link is added to the request.`}
                  </p>
                )}
                {pro && !canTakeRequest(pro) && (
                  <p className="mt-3 text-xs text-muted-foreground">{pro.name} has no referral slots left this month. Pick someone else.</p>
                )}
                <div className="mt-4 max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
                  {ordered.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => { setDraft((d) => ({ ...d, professionalId: p.id, message: d.message || DEFAULT_MSG(p, student), role: d.role || p.openPositions[0] || '' })); setStep(2) }}
                      className={cn(
                        'flex w-full items-center gap-3.5 rounded-xl border border-border p-3.5 text-left transition-all hover:border-primary/40',
                        draft.professionalId === p.id && 'border-primary bg-primary/5',
                      )}
                    >
                      <GAvatar name={p.name} tint={p.gradient} className="h-11 w-11 shrink-0 text-xs" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-semibold">{p.name} {p.verified && <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-label="Work email verified" />}</div>
                        <TrustLabel professionalId={p.id} linkedin={p.linkedinUrl} className="mb-1" />
                        {(p.designation || p.company) && <div className="truncate text-xs text-muted-foreground">{[p.designation, p.company].filter(Boolean).join(' · ')}</div>}
                        <div className="mt-0.5 text-xs text-muted-foreground sm:hidden"><span className="font-semibold text-success">{p.responseRate !== null ? `${p.responseRate}% responds` : 'New'}</span> · {slotsLeft(p)} slots left</div>
                        {activeLabel(p.lastActiveDays) && <div className={cn('mt-0.5 text-xs', activeBucket(p.lastActiveDays) === 'week' ? 'font-medium text-success' : 'text-muted-foreground')}>{activeLabel(p.lastActiveDays)}</div>}
                      </div>
                      <div className="hidden text-right text-xs text-muted-foreground sm:block">
                        <div className="font-semibold text-success">{p.responseRate !== null ? `${p.responseRate}% responds` : 'New'}</div>
                        <div>{slotsLeft(p)} slots left</div>
                      </div>
                      {draft.professionalId === p.id && <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />}
                    </button>
                  ))}
                  {filtered.length === 0 && (
                    <div className="flex flex-col items-center py-12 text-center">
                      <UserX className="h-8 w-8 text-muted-foreground" />
                      <p className="mt-3 text-sm font-medium">No professionals found</p>
                      <p className="mt-1 text-xs text-muted-foreground">Try a different search term</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {step === 2 && (
            <Card className="">
              <CardContent className="p-4 sm:p-6">
                <h2 className="font-display text-lg font-bold sm:text-xl">Which job is this for?</h2>
                <p className="mt-1 text-sm text-muted-foreground">{firstName} has to find the exact opening inside {pro?.company?.replace(/[.\s]+$/, '') || 'their company'}. The more you give, the faster they can refer you.</p>
                {pro && !canTakeRequest(pro) && (
                  <p className="mt-3 text-xs text-muted-foreground">{pro.name} has no referral slots left this month. Go back and pick someone else.</p>
                )}
                {pro && activeBucket(pro.lastActiveDays) === 'older' && (
                  <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" aria-hidden />
                    <div>
                      <div className="text-sm font-semibold">{firstName} has not opened DirectRefer for over a month</div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">They will still get your request, but a reply may take longer. <button type="button" onClick={() => setStep(1)} className="font-semibold text-foreground underline">Pick someone else</button></p>
                    </div>
                  </div>
                )}
                {(needs.length > 0 || pro?.referralPolicy?.trim()) && (
                  <div className="mt-4 rounded-xl border border-border bg-muted/30 p-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">What {firstName} asks for</div>
                    {needs.length > 0 && (
                      <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                        <li className="flex items-center gap-2 text-sm">{draft.resumeName ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />} Resume</li>
                        {needs.map((n) => (
                          <li key={n} className="flex items-center gap-2 text-sm">
                            {needMet(n, needsInput) ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                            {REFERRAL_NEED_LABEL[n]}
                          </li>
                        ))}
                      </ul>
                    )}
                    {pro?.referralPolicy?.trim() && <p className={cn('text-sm leading-relaxed text-muted-foreground', needs.length > 0 ? 'mt-3' : 'mt-2')}>“{pro.referralPolicy.trim()}”</p>}
                  </div>
                )}
                <div className="mt-4 space-y-1.5">
                  <Label htmlFor="role">Job title</Label>
                  <Input id="role" value={draft.role} onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))} className="h-12 rounded-xl" placeholder="e.g. Software Engineer II" />
                </div>
                <div className="mt-4 space-y-1.5">
                  <Label htmlFor="job-link">Job link {jobNeeds.includes('job_link') ? <span className="font-normal text-primary">(needed)</span> : <span className="font-normal text-muted-foreground">(optional)</span>}</Label>
                  <Input
                    id="job-link"
                    type="url"
                    inputMode="url"
                    autoComplete="off"
                    maxLength={JOB_LINK_MAX_LENGTH}
                    value={draft.jobLink}
                    onChange={(e) => setDraft((d) => ({ ...d, jobLink: e.target.value }))}
                    aria-invalid={!!jobLink.error}
                    aria-describedby="job-link-help"
                    className="h-12 rounded-xl"
                    placeholder="https://company.com/careers/job-id"
                  />
                  <p id="job-link-help" role={jobLink.error ? 'alert' : undefined} className={cn('text-xs', jobLink.error ? 'text-destructive' : 'text-muted-foreground')}>
                    {jobLink.error ?? 'Copy the address of the job posting from the company careers page.'}
                  </p>
                </div>
                <div className="mt-4 space-y-1.5">
                  <Label htmlFor="job-ref">Job ID {jobNeeds.includes('job_id') ? <span className="font-normal text-primary">(needed)</span> : <span className="font-normal text-muted-foreground">(optional)</span>}</Label>
                  <Input
                    id="job-ref"
                    autoComplete="off"
                    maxLength={JOB_REF_MAX_LENGTH}
                    value={draft.jobRef}
                    onChange={(e) => setDraft((d) => ({ ...d, jobRef: e.target.value }))}
                    aria-invalid={!!jobRef.error}
                    aria-describedby="job-ref-help"
                    className="h-12 rounded-xl"
                    placeholder="e.g. REQ-12345"
                  />
                  <p id="job-ref-help" role={jobRef.error ? 'alert' : undefined} className={cn('text-xs', jobRef.error ? 'text-destructive' : 'text-muted-foreground')}>
                    {jobRef.error ?? 'The number on the job posting. Most referral forms inside a company ask for it.'}
                  </p>
                </div>
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="job-desc">Job description {jobNeeds.includes('job_description') ? <span className="font-normal text-primary">(needed)</span> : <span className="font-normal text-muted-foreground">(optional)</span>}</Label>
                    <span className={cn('text-xs tabular-nums', jobDescription.error ? 'text-destructive' : 'text-muted-foreground')}>{draft.jobDescription.length} / {JOB_DESCRIPTION_MAX_LENGTH}</span>
                  </div>
                  <Textarea
                    id="job-desc"
                    value={draft.jobDescription}
                    onChange={(e) => setDraft((d) => ({ ...d, jobDescription: e.target.value }))}
                    rows={5}
                    aria-invalid={!!jobDescription.error}
                    aria-describedby="job-desc-help"
                    className="resize-none"
                    placeholder="Paste the main part of the job posting here."
                  />
                  <p id="job-desc-help" role={jobDescription.error ? 'alert' : undefined} className={cn('text-xs', jobDescription.error ? 'text-destructive' : 'text-muted-foreground')}>
                    {jobDescription.error ?? 'Job postings get taken down. Pasting it here keeps a copy for both of you.'}
                  </p>
                </div>
                {!mustPointAtJob && (
                  <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-border px-3.5 py-2.5">
                    <input
                      type="checkbox"
                      checked={draft.noOpening}
                      onChange={(e) => setDraft((d) => ({ ...d, noOpening: e.target.checked }))}
                      className="h-4 w-4 shrink-0 accent-primary"
                    />
                    <span className="text-sm">I have not found a specific opening yet</span>
                  </label>
                )}
                {!jobStepReady && draft.role.trim().length > 1 && (
                  <p role="status" className="mt-3 text-xs text-muted-foreground">
                    {missingNeeds(jobNeeds, needsInput).length > 0
                      ? `Still needed: ${missingNeeds(jobNeeds, needsInput).map((n) => REFERRAL_NEED_LABEL[n]).join(', ')}.`
                      : !noOpening && !hasJobPointer(needsInput) ? 'Add a job link or a job ID to continue, or tick the box above.' : ''}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {step === 3 && (
            <Card className="">
              <CardContent className="p-4 sm:p-6">
                <h2 className="font-display text-lg font-bold sm:text-xl">How do you know {pro?.name?.split(' ')[0]}?</h2>
                <p className="mt-1 text-sm text-muted-foreground">This helps the professional understand your connection and decide faster.</p>
                <div className="mt-4 space-y-2">
                  {REFERRAL_RELATIONSHIPS.map((rel) => (
                    <button
                      key={rel.value}
                      onClick={() => setDraft((d) => ({ ...d, relationshipType: rel.value }))}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-xl border border-border p-3.5 text-left transition-all hover:border-primary/40',
                        draft.relationshipType === rel.value && 'border-primary bg-primary/5',
                      )}
                    >
                      <div className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors shrink-0',
                        draft.relationshipType === rel.value ? 'border-primary bg-primary' : 'border-border',
                      )}>
                        {draft.relationshipType === rel.value && <Check className="h-3 w-3 text-white" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{rel.label}</div>
                        <div className="text-xs text-muted-foreground">{rel.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="mt-4 space-y-1.5">
                  <Label htmlFor="rel-note">Additional context (optional)</Label>
                  <Textarea
                    id="rel-note"
                    value={draft.relationshipNote}
                    onChange={(e) => setDraft((d) => ({ ...d, relationshipNote: e.target.value }))}
                    rows={2}
                    className="resize-none"
                    placeholder="e.g. Worked together at Acme Corp on the payments team"
                  />
                </div>
                <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                  <div className="flex items-start gap-3">
                    <Handshake className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                    <div>
                      <div className="text-sm font-semibold text-amber-700 dark:text-amber-400">Referral etiquette</div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{POLICY_ACKNOWLEDGMENT}</p>
                      <label className="mt-1.5 flex min-h-11 cursor-pointer items-center gap-2 md:mt-2.5 md:min-h-0 md:items-start">
                        <input
                          type="checkbox"
                          checked={draft.policyAcknowledged}
                          onChange={(e) => setDraft((d) => ({ ...d, policyAcknowledged: e.target.checked }))}
                          className="h-4 w-4 accent-amber-500 md:mt-0.5"
                        />
                        <span className="text-xs font-medium text-foreground">I acknowledge and agree</span>
                      </label>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 4 && (
            <Card className="">
              <CardContent className="p-4 sm:p-6">
                <h2 className="font-display text-lg font-bold sm:text-xl">Your resume and links</h2>
                <p className="mt-1 text-sm text-muted-foreground">PDF up to 10MB. Your resume goes with the request.</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,application/pdf"
                  onChange={handleResumeUpload}
                />
                {!draft.resumeName ? (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-border py-12 transition-colors hover:border-primary/50 hover:bg-primary/[0.03]"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><FileUp className="h-5 w-5" /></div>
                    <div className="mt-3 text-sm font-semibold"><span className="md:hidden">Tap</span><span className="hidden md:inline">Click</span> to upload</div>
                    <div className="mt-1 text-xs text-muted-foreground">PDF up to 10MB</div>
                  </button>
                ) : (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center gap-3.5 rounded-xl border border-success/30 bg-success/5 p-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10 text-success"><FileText className="h-5 w-5" /></div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{draft.resumeName}</div>
                        <div className="text-xs text-muted-foreground">Uploaded</div>
                      </div>
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>Replace file</Button>
                  </div>
                )}
                {profileNeeds.includes('notice_period') && (
                  <div className="mt-6 space-y-1.5">
                    <Label htmlFor="notice">Notice period <span className="font-normal text-primary">(needed)</span></Label>
                    <Input id="notice" value={draft.noticePeriod} onChange={(e) => setDraft((d) => ({ ...d, noticePeriod: e.target.value }))} placeholder="e.g. 30 days, or can join now" className="h-12 rounded-xl" />
                    <p className="text-xs text-muted-foreground">{firstName} asks for this. It is saved to your profile.</p>
                  </div>
                )}
                <h3 className="mt-6 text-sm font-semibold">Your links <span className="font-normal text-muted-foreground">(filled from your profile)</span></h3>
                <div className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="li">LinkedIn profile {profileNeeds.includes('linkedin') && <span className="font-normal text-primary">(needed)</span>}</Label>
                    <Input id="li" value={draft.linkedinUrl} onChange={(e) => setDraft((d) => ({ ...d, linkedinUrl: e.target.value }))} placeholder="https://linkedin.com/in/yourname" className="h-12 rounded-xl" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="gh">GitHub</Label>
                    <Input id="gh" value={draft.githubUrl} onChange={(e) => setDraft((d) => ({ ...d, githubUrl: e.target.value }))} placeholder="github.com/yourname" className="h-12 rounded-xl" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pf">Portfolio website</Label>
                    <Input id="pf" value={draft.portfolioUrl} onChange={(e) => setDraft((d) => ({ ...d, portfolioUrl: e.target.value }))} placeholder="https://yoursite.dev" className="h-12 rounded-xl" />
                  </div>
                  {(draft.linkedinUrl || draft.githubUrl || draft.portfolioUrl) && (
                    <div className="rounded-xl border border-border bg-muted/30 p-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Preview — what the professional will see</div>
                      <div className="flex flex-wrap gap-2">
                        {draft.linkedinUrl && (
                          <a href={profileLink(draft.linkedinUrl, 'linkedin')} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted transition-colors">
                            <Linkedin className="h-4 w-4 text-[#0A66C2]" /> LinkedIn
                          </a>
                        )}
                        {draft.githubUrl && (
                          <a href={profileLink(draft.githubUrl, 'github')} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted transition-colors">
                            <Github className="h-4 w-4" /> GitHub
                          </a>
                        )}
                        {draft.portfolioUrl && (
                          <a href={profileLink(draft.portfolioUrl, 'web')} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted transition-colors">
                            <Globe className="h-4 w-4 text-primary" /> Portfolio
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {step === 5 && (
            <Card className="">
              <CardContent className="p-4 sm:p-6">
                <h2 className="font-display text-lg font-bold sm:text-xl">Your referral message</h2>
                <p className="mt-1 text-sm text-muted-foreground">Say who you are and why you fit this job. Keep it short.</p>
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="msg">Message</Label>
                    <span className={cn('text-xs', draft.message.length >= 40 ? 'text-success' : 'text-muted-foreground')}>{draft.message.length} / 40+ chars</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Button type="button" variant="secondary" size="lg" onClick={fillDraftNote}>
                      <Sparkles className="mr-1.5 h-4 w-4" aria-hidden /> {draft.message.trim() ? 'Draft again' : 'Draft referral note'}
                    </Button>
                    <span className="text-xs text-muted-foreground">Written from your profile and the target role. Edit it before you send.</span>
                  </div>
                  <Textarea
                    id="msg"
                    value={draft.message}
                    onChange={(e) => setDraft((d) => ({ ...d, message: e.target.value }))}
                    rows={7}
                    className="resize-none"
                    placeholder="Introduce yourself, name the exact role, and share one proof point…"
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {step === 6 && pro && (
            <Card className="">
              <CardContent className="p-4 sm:p-6">
                <h2 className="font-display text-lg font-bold sm:text-xl">Review & send</h2>
                <p className="mt-1 text-sm text-muted-foreground">Make sure everything looks right — this lands directly in {pro.name.split(' ')[0]}'s inbox.</p>
                <div className="mt-5 space-y-4">
                  <div className="flex items-center gap-3.5 rounded-xl border border-border p-4">
                    <GAvatar name={pro.name} tint={pro.gradient} className="h-12 w-12 shrink-0 text-sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold">{pro.name}</div>
                      {(pro.designation || pro.company) && <div className="text-xs text-muted-foreground">{[pro.designation, pro.company].filter(Boolean).join(' · ')}</div>}
                    </div>
                    {pro.company && <CompanyChip name={pro.company} />}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border p-4">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Target role</div>
                        <button onClick={() => setStep(2)} className="-m-2 p-2 text-[11px] font-medium text-primary hover:underline">Edit</button>
                      </div>
                      <div className="mt-1 text-sm font-medium">{draft.role || pro.openPositions[0] || 'Open role'}</div>
                      <JobLink url={jobLink.url} className="mt-1" />
                      {jobRef.ref && <p className="mt-1 text-sm"><span className="text-muted-foreground">Job ID: </span><span className="break-all font-mono text-[13px]">{jobRef.ref}</span></p>}
                    </div>
                    <div className="rounded-xl border border-border p-4">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resume</div>
                        <button onClick={() => setStep(4)} className="-m-2 p-2 text-[11px] font-medium text-primary hover:underline">Edit</button>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-sm font-medium"><FileText className="h-4 w-4 text-primary" /> {draft.resumeName}</div>
                    </div>
                  </div>
                  {jobDescription.text && (
                    <div className="rounded-xl border border-border p-4">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Job description</div>
                        <button onClick={() => setStep(2)} className="-m-2 p-2 text-[11px] font-medium text-primary hover:underline">Edit</button>
                      </div>
                      <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{jobDescription.text}</p>
                    </div>
                  )}
                  {draft.relationshipType && (
                    <div className="rounded-xl border border-border p-4">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Connection</div>
                        <button onClick={() => setStep(3)} className="-m-2 p-2 text-[11px] font-medium text-primary hover:underline">Edit</button>
                      </div>
                      <div className="mt-1 text-sm font-medium">{REFERRAL_RELATIONSHIPS.find((r) => r.value === draft.relationshipType)?.label}</div>
                      {draft.relationshipNote && <div className="mt-0.5 text-xs text-muted-foreground">{draft.relationshipNote}</div>}
                    </div>
                  )}
                  {(draft.linkedinUrl || draft.portfolioUrl || draft.githubUrl) && (
                    <div className="rounded-xl border border-border p-4">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Links</div>
                        <button onClick={() => setStep(4)} className="-m-2 p-2 text-[11px] font-medium text-primary hover:underline">Edit</button>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-2 break-all">
                        {draft.linkedinUrl && <Chip tone="primary"><Linkedin className="mr-1 h-3 w-3 text-[#0A66C2]" /> {draft.linkedinUrl}</Chip>}
                        {draft.githubUrl && <Chip tone="primary"><Github className="mr-1 h-3 w-3" /> {draft.githubUrl}</Chip>}
                        {draft.portfolioUrl && <Chip tone="primary"><Globe className="mr-1 h-3 w-3 text-primary" /> {draft.portfolioUrl}</Chip>}
                      </div>
                    </div>
                  )}
                  <div className="rounded-xl border border-border p-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Message</div>
                      <button onClick={() => setStep(5)} className="-m-2 p-2 text-[11px] font-medium text-primary hover:underline">Edit</button>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">"{draft.message}"</p>
                  </div>
                  {(draft.noticePeriod.trim() || student.noticePeriod || student.workPreference || student.whyFit) && (
                    <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Candidate snapshot</div>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {(draft.noticePeriod.trim() || student.noticePeriod) && <Chip tone="primary"><Clock className="mr-1 h-3 w-3" /> {draft.noticePeriod.trim() || student.noticePeriod}</Chip>}
                        {student.workPreference && <Chip tone="primary"><Briefcase className="mr-1 h-3 w-3" /> {student.workPreference}</Chip>}
                        {student.whyFit && <Chip tone="primary"><Sparkles className="mr-1 h-3 w-3" /> Fit: {student.whyFit.length > 60 ? `${student.whyFit.slice(0, 60)}…` : student.whyFit}</Chip>}
                      </div>
                    </div>
                  )}
                  {!draft.noticePeriod.trim() && !student.noticePeriod && (
                    <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                      Tip: add your notice period to your profile so they know when you can start. <button onClick={() => navigate('/app/profile')} className="font-semibold text-foreground underline">Add now</button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

           {step === 7 && pro && (
             <Card className="overflow-hidden">
               <CardContent className="relative flex flex-col items-center px-6 py-14 text-center">
                 <div className="absolute inset-0 bg-gradient-to-b from-success/10 to-transparent" />
                 <motion.div
                   initial={{ scale: 0 }}
                   animate={{ scale: 1 }}
                   transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.1 }}
                   className="relative flex h-20 w-20 items-center justify-center rounded-full bg-primary text-white"
                 >
                   <Check className="h-10 w-10" strokeWidth={3} />
                 </motion.div>
                 <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="relative">
                   <h2 className="font-display mt-6 text-2xl font-bold">Referral request sent</h2>
                   <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                     {replyPromise(pro.name, pro.avgReplyHours)} We'll notify you the moment they respond, and you can track progress in My Referrals.
                   </p>
                   <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
                     <Button className="bg-primary" asChild>
                       <Link to="/app/referrals">Track my referrals <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
                     </Button>
                     <Button variant="secondary" asChild>
                       <Link to="/app/professionals">Request another</Link>
                     </Button>
                     <LinkedInShareButton role={draft.role || pro.openPositions[0] || 'this role'} company={pro.company} professionalName={pro.name} variant="secondary" />
                   </div>
                 </motion.div>
               </CardContent>
             </Card>
           )}

           {step === 7 && (
             <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}>
               <Card className="border-primary/20 bg-primary/[0.03]">
                 <CardContent className="flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
                   <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                     <Users className="h-6 w-6 text-primary" />
                   </div>
                   <div className="flex-1">
                     <h3 className="text-sm font-semibold">Are you a professional at {pro?.company || 'a top company'}?</h3>
                     <p className="mt-1 text-xs text-muted-foreground">Help others get referred — build your professional reputation and help your community. Verified employees get priority visibility.</p>
                   </div>
                   <Button variant="secondary" className="shrink-0" asChild>
                     <Link to="/login?role=professional">Become a professional</Link>
                   </Button>
                 </CardContent>
               </Card>
             </motion.div>
           )}
        </motion.div>
      </AnimatePresence>

      {step < 7 && (
        <div className="fixed inset-x-0 bottom-[var(--dock-space,calc(64px+env(safe-area-inset-bottom,0px)))] z-30 border-t border-border bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:sticky md:inset-x-auto md:bottom-0 md:z-20 md:px-0">
          <div className="flex items-center justify-between gap-3">
            <div className="shrink-0 text-xs text-muted-foreground tabular-nums">Step {step} of {STEPS.length - 1}</div>
            {step < 6 ? (
              <Button onClick={next} disabled={!canNext} className="h-10 flex-1 rounded-lg px-4 sm:flex-none">
                Continue <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={submit} disabled={sending || requestsPaused} className="h-10 flex-1 rounded-lg px-4 sm:flex-none">
                {sending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Send className="mr-1.5 h-4 w-4" />}
                {sending ? 'Sending…' : 'Send referral request'}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
