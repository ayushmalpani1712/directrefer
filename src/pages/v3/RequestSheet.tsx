import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, FileText, X } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { usePlatformFlags } from '@/hooks/usePlatformFlags'
import { actionBlocked, PAUSED_COPY } from '@/lib/platformFlags'
import { checkRateLimit, checkServerRateLimit } from '@/lib/rateLimit'
import { logAndCheckActivity } from '@/lib/suspiciousActivity'
import { uploadResume } from '@/lib/db'
import { JOB_LINK_MAX_LENGTH, parseJobLink } from '@/lib/jobLink'
import { JOB_REF_MAX_LENGTH, parseJobRef } from '@/lib/jobRef'
import { JOB_DESCRIPTION_MAX_LENGTH, REFERRAL_NEED_LABEL, parseJobDescription } from '@/lib/referralNeeds'
import { clearRequestDraft, readRequestDraft, writeRequestDraft } from '@/lib/requestDraft'
import { activeBucket } from '@/lib/lastActive'
import { canTakeRequest } from '@/lib/professionalRules'
import { NOTE_KINDS, NOTE_MAX_LENGTH, NOTE_MIN_LENGTH, hasPlaceholder, noteTemplate, type NoteKind } from '@/lib/noteTemplates'
import { REPLY_WINDOW_DAYS } from '@/lib/requestRows'
import type { Professional, ReferralRequest } from '@/data/constants'
import { Avatar, CompanyName, firstName } from '@/components/v3/parts'
import { cn } from '@/lib/utils'
import { replyFact, replyText } from './feedText'

export const SHEET_STATES = ['loading', 'empty', 'error', 'limit', 'sent'] as const
export type SheetState = (typeof SHEET_STATES)[number]

const MAX_ACTIVE_REQUESTS = 5

interface SheetDraft {
  v: 3
  professionalId: string
  title: string
  link: string
  jid: string
  description: string
  linkedin: string
  notice: string
  note: string
  kind: NoteKind
  edited: boolean
}

type Problem = 'title' | 'link' | 'jid' | 'description' | 'linkedin' | 'notice' | 'note' | 'resume'

export function RequestSheet({ pro, moveFrom, loading, forced, onClose }: { pro: Professional | undefined; moveFrom?: ReferralRequest; loading: boolean; forced: SheetState | null; onClose: () => void }) {
  const { addRequest, updateStudent, setStudentResume, student, requests, canSendReferral, nextReferralReset, role, referralAction } = useApp()
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const requestsPaused = actionBlocked(usePlatformFlags(), 'referralRequests', role)
  const userId = user?.id
  const proId = pro?.id
  const first = firstName(pro?.name, 'them')
  const needs = useMemo(() => pro?.referralNeeds ?? [], [pro?.referralNeeds])

  const [draft, setDraft] = useState<SheetDraft>(() => ({
    v: 3,
    professionalId: proId ?? '',
    title: searchParams.get('role')?.trim() ?? '',
    link: parseJobLink(searchParams.get('jobLink') ?? '').url ?? '',
    jid: '',
    description: '',
    linkedin: student.links.linkedin || '',
    notice: student.noticePeriod ?? '',
    note: '',
    kind: 'short',
    edited: false,
  }))
  const [restoredFor, setRestoredFor] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [moved, setMoved] = useState<{ name: string; withdrawn: boolean } | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [moreJob, setMoreJob] = useState(false)
  const submitting = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const refs = useRef<Partial<Record<Problem, HTMLElement | null>>>({})

  useEffect(() => {
    if (!userId || !proId || restoredFor === proId) return
    const saved = readRequestDraft<SheetDraft>(userId, proId)
    if (saved?.draft?.v === 3) setDraft({ ...saved.draft, professionalId: proId })
    else setDraft((d) => ({ ...d, professionalId: proId }))
    setRestoredFor(proId)
  }, [userId, proId, restoredFor])

  const moveId = moveFrom?.id
  useEffect(() => {
    if (!moveFrom || restoredFor !== proId) return
    setDraft((d) => (d.title || d.link || d.jid || d.description ? d : {
      ...d,
      title: moveFrom.role ?? '',
      link: parseJobLink(moveFrom.jobUrl ?? '').url ?? '',
      jid: moveFrom.jobRef ?? '',
      description: moveFrom.jobDescription ?? '',
    }))
  }, [moveFrom, restoredFor, proId])

  useEffect(() => {
    setDraft((d) => ({
      ...d,
      linkedin: d.linkedin || student.links.linkedin || '',
      notice: d.notice || student.noticePeriod || '',
    }))
  }, [student.links.linkedin, student.noticePeriod])

  const template = useMemo(() => noteTemplate(draft.kind, {
    referrerName: pro?.name ?? '',
    company: pro?.company,
    jobTitle: draft.title,
    lastTitle: student.experience[0]?.title,
    lastOrg: student.experience[0]?.org,
    headline: student.headline,
    degree: student.education[0]?.degree,
    school: student.education[0]?.school,
    skills: student.skills,
  }), [draft.kind, draft.title, pro?.name, pro?.company, student.experience, student.education, student.headline, student.skills])
  const note = draft.edited ? draft.note : template

  useEffect(() => {
    if (!userId || !proId || restoredFor !== proId || sent) return
    const t = window.setTimeout(() => {
      if (draft.title || draft.link || draft.jid || draft.description || draft.edited) writeRequestDraft(userId, proId, { step: 2, draft })
    }, 600)
    return () => window.clearTimeout(t)
  }, [draft, userId, proId, restoredFor, sent])

  const set = (patch: Partial<SheetDraft>) => { setDraft((d) => ({ ...d, ...patch })); if (failure) setFailure(null) }

  const link = parseJobLink(draft.link)
  const jid = parseJobRef(draft.jid)
  const description = parseJobDescription(draft.description)
  const hasResume = forced === 'empty' ? false : !!student.resumeFile?.name
  const activeCount = requests.filter((r) => r.requesterId === userId && r.id !== moveId && (r.status === 'requested' || r.status === 'under_review')).length
  const limitText = requestsPaused
    ? PAUSED_COPY.referralRequests
    : !canSendReferral || forced === 'limit'
      ? 'You have sent 5 requests today, which is the daily limit. Your draft is saved. Send it tomorrow.'
      : activeCount >= MAX_ACTIVE_REQUESTS
        ? `You have ${activeCount} requests waiting for a reply. A place opens when one is answered or you withdraw one. Your draft is saved.`
        : null

  const problems: Record<Problem, boolean> = {
    title: draft.title.trim().length < 2,
    link: !!link.error || (needs.includes('job_link') && !link.url),
    jid: !!jid.error || (needs.includes('job_id') && !jid.ref),
    description: !!description.error || (needs.includes('job_description') && !description.text),
    linkedin: needs.includes('linkedin') && !draft.linkedin.trim(),
    notice: needs.includes('notice_period') && !draft.notice.trim(),
    note: note.trim().length < NOTE_MIN_LENGTH || hasPlaceholder(note),
    resume: !hasResume,
  }
  const jobExtras = moreJob || needs.some((n) => n === 'job_link' || n === 'job_id' || n === 'job_description') || Boolean(draft.link.trim() || draft.jid.trim() || draft.description.trim())
  const problemCount = Object.values(problems).filter(Boolean).length
  const show = (p: Problem) => tried && problems[p]

  const asksFor = [...needs.map((n) => REFERRAL_NEED_LABEL[n].toLowerCase().replace('job id', 'job ID').replace('linkedin', 'LinkedIn')), 'resume'].join(', ')
  const needsJob = [needs.includes('job_link') && 'the job link', needs.includes('job_id') && 'the job ID'].filter(Boolean) as string[]
  const jobHelp = show('link') && show('jid')
    ? `${first} needs the job link and the job ID.`
    : show('link')
      ? link.error ?? 'Add the full job link, starting with https://'
      : show('jid')
        ? jid.error ?? 'Add the job ID from the posting.'
        : needsJob.length > 0
          ? `${first} needs ${needsJob.join(' and ')}.`
          : 'Add the job link or ID if you have one. It helps you get a faster reply.'

  const onResume = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !userId) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setFailure('Please upload your resume as a PDF.')
      e.target.value = ''
      return
    }
    setUploading(true)
    try {
      const result = await uploadResume(userId, file)
      if (result) {
        const kb = result.size / 1024
        setStudentResume({ name: result.name, size: kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`, date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), url: result.url })
        setFailure(null)
      } else {
        setFailure('The resume did not upload. Try again.')
      }
    } catch {
      setFailure('The resume did not upload. Try again.')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    const firstProblem = (['title', 'link', 'jid', 'description', 'note', 'linkedin', 'notice', 'resume'] as Problem[]).find((k) => problems[k])
    if (firstProblem) { refs.current[firstProblem]?.focus(); return }
    if (!pro || limitText || submitting.current) return
    submitting.current = true
    setSending(true)
    setFailure(null)
    try {
      if (!checkRateLimit('referral-request', 5, 60_000) || !await checkServerRateLimit('referral_request', 5, 60)) {
        setFailure('Too many requests in a short time. Wait a minute and try again.')
        return
      }
      const snapshot: string[] = []
      const notice = draft.notice.trim() || student.noticePeriod
      if (notice) snapshot.push(`Notice: ${notice}`)
      if (student.workPreference) snapshot.push(`Work: ${student.workPreference}`)
      if (student.whyFit) snapshot.push(`Why fit: ${student.whyFit}`)
      const saved = await addRequest({
        id: `r${Date.now()}`,
        student: student.name,
        requesterId: userId,
        studentEmail: user?.email,
        professionalId: pro.id,
        role: draft.title.trim(),
        jobUrl: link.url ?? undefined,
        jobRef: jid.ref ?? undefined,
        jobDescription: description.text ?? undefined,
        status: 'requested',
        pipelineStage: 'requested',
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        note: snapshot.length > 0 ? `${note.trim()}\n\n— Candidate snapshot —\n${snapshot.join('\n')}` : note.trim(),
        progress: 15,
        policyAcknowledged: true,
      })
      if (!saved.ok) {
        setFailure(saved.message || 'The request did not send. Nothing was lost. Check your connection and try again.')
        return
      }
      const linkedin = draft.linkedin.trim()
      if (linkedin && linkedin !== (student.links.linkedin || '')) void updateStudent({ links: { ...student.links, linkedin } }).catch(() => undefined)
      if (draft.notice.trim() && draft.notice.trim() !== (student.noticePeriod ?? '')) void updateStudent({ noticePeriod: draft.notice.trim() }).catch(() => undefined)
      clearRequestDraft(userId, pro.id)
      if (moveFrom) {
        const withdrawn = await referralAction(moveFrom.id, 'cancel').catch(() => false)
        setMoved({ name: firstName(moveFrom.professionalName, 'the first person'), withdrawn })
      }
      setSent(true)
      void logAndCheckActivity('mass_referral', { professionalId: pro.id }).catch(() => undefined)
    } finally {
      submitting.current = false
      setSending(false)
    }
  }

  const view: 'loading' | 'sent' | 'gone' | 'form' = forced === 'loading' || (loading && !pro)
    ? 'loading'
    : forced === 'sent' || sent
      ? 'sent'
      : !pro || pro.id === userId || !canTakeRequest(pro)
        ? 'gone'
        : 'form'
  const errorText = forced === 'error' ? 'The request did not send. Nothing was lost. Check your connection and try again.' : failure
  const away = pro && activeBucket(pro.lastActiveDays) === 'older'
  const hint = limitText
    ? `Draft saved. ${requestsPaused ? 'Sending is paused for now.' : !canSendReferral || forced === 'limit' ? `Sending opens again ${nextReferralReset === 'Now' ? 'shortly' : `in ${nextReferralReset}`}.` : 'Sending opens when a place is free.'}`
    : problemCount > 0
      ? tried ? `${problemCount} ${problemCount === 1 ? 'thing' : 'things'} to fix above` : 'Draft saved'
      : 'Ready to send'

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="v3-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className="v3 v3-sheet-in v3-panel"
        >
          <header className="flex items-center gap-3 border-b border-v3-line px-4 py-4 sm:px-6">
            {pro ? <Avatar name={pro.name} /> : <span className="skel size-9 rounded-full" />}
            <div className="min-w-0 flex-1">
              <Dialog.Title className="t-head truncate">{pro ? (moveFrom ? `Move your request to ${first}` : `Ask ${first} for a referral`) : 'Ask for a referral'}</Dialog.Title>
              {pro && <p className="t-meta truncate">{pro.designation}{pro.designation && pro.company ? ' at ' : ''}{pro.company && <CompanyName name={pro.company} logoUrl={pro.companyLogoUrl} />}{replyFact(pro) ? `, ${replyFact(pro)}` : ''}</p>}
            </div>
            <Dialog.Close className="panel-close" aria-label="Close"><X className="size-5" strokeWidth={1.75} aria-hidden /></Dialog.Close>
          </header>

          {view === 'loading' && (
            <div className="flex-1 px-4 py-6 sm:px-6" aria-busy="true" aria-label="Loading your details">
              <span className="skel h-3 w-20" /><span className="skel mt-4 h-10 w-full" /><span className="skel mt-4 h-10 w-full" />
              <span className="skel mt-10 h-3 w-24" /><span className="skel mt-4 h-32 w-full" />
              <span className="skel mt-10 h-3 w-24" /><span className="skel mt-4 h-10 w-full" />
            </div>
          )}

          {view === 'gone' && (
            <div className="flex-1 px-4 py-6 sm:px-6" role="status">
              <p className="t-head">{pro && pro.id !== userId ? `${first} is not taking requests right now` : 'This person is not available'}</p>
              <p className="t-sub mt-2">{pro && pro.id !== userId ? 'Their places for this month are full, or they paused requests. You can ask someone else at the same company.' : 'The link may be old. Pick someone from the list.'}</p>
              <div className="mt-6 grid gap-2">
                <button type="button" className="btn-primary" onClick={onClose}>Back to the list</button>
              </div>
            </div>
          )}

          {view === 'sent' && (
            <div className="flex-1 px-4 py-6 sm:px-6" role="status">
              <span className="mb-5 flex size-12 items-center justify-center rounded-full bg-v3-ok-soft text-v3-ok"><Check className="size-6" strokeWidth={2} aria-hidden /></span>
              <p className="t-title">{moved ? 'Request moved' : 'Request sent'}</p>
              {moved && <p className="t-sub mt-2" data-moved={moved.withdrawn ? 'withdrawn' : 'open'}>{moved.withdrawn ? `Your earlier request to ${moved.name} is withdrawn. This does not count against them.` : `Your earlier request to ${moved.name} is still open. You can withdraw it in My requests.`}</p>}
              <p className="t-sub mt-2">
                {pro?.avgReplyHours != null ? `${first} usually ${replyText(pro.avgReplyHours)}. ` : `${first} will see it in their requests. `}
                With no reply in <span className="num">{REPLY_WINDOW_DAYS}</span> days, the request closes and you can ask someone else.
              </p>
              <div className="mt-6 grid gap-2">
                <Link to="/app/referrals" className="btn-primary">Follow this request</Link>
                <button type="button" className="btn-ghost" onClick={onClose}>Ask another person</button>
              </div>
            </div>
          )}

          {view === 'form' && pro && (
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
              <div className="flex-1 overflow-y-auto">
                {limitText && (
                  <div className="notice mx-4 mt-4 sm:mx-6" role="status"><p className="notice-text">{limitText}</p></div>
                )}
                {errorText && (
                  <div className="notice mx-4 mt-4 sm:mx-6" role="alert"><p className="notice-text">{errorText}</p></div>
                )}
                {away && !limitText && !errorText && (
                  <div className="notice mx-4 mt-4 sm:mx-6" role="status"><p className="notice-text">{first} has not been active for over a month. A reply may be slow.</p><button type="button" className="btn-secondary shrink-0" onClick={onClose}>Pick someone else</button></div>
                )}

                {moveFrom && !limitText && !errorText && (
                  <div className="notice mx-4 mt-4 sm:mx-6" role="status" data-move-note><p className="notice-text">The job details are copied from your request to {firstName(moveFrom.professionalName, 'the first person')}. That request is withdrawn when you send this one.</p></div>
                )}

                <section aria-labelledby="s-job" className="border-b border-v3-line px-4 py-6 sm:px-6">
                  <h2 id="s-job" className="t-head">The job</h2>
                  <p className="t-meta mt-1" data-asks-for>{first} asks for: {asksFor}.</p>
                  <div className="mt-4 grid gap-4">
                    <div>
                      <label className="field-label" htmlFor="rs-title">Job title</label>
                      <input id="rs-title" ref={(el) => { refs.current.title = el }} className="field" placeholder="Backend Engineer" maxLength={120} value={draft.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={show('title')} aria-describedby="rs-title-msg" />
                      {show('title') && <span id="rs-title-msg" className="field-error">Add the job title so {first} knows the role.</span>}
                    </div>
                    {jobExtras && <div className="grid grid-cols-[minmax(0,1fr)_128px] gap-3">
                      <div>
                        <label className="field-label" htmlFor="rs-link">Job link</label>
                        <input id="rs-link" ref={(el) => { refs.current.link = el }} type="url" inputMode="url" className="field" placeholder="https://company.com/careers" maxLength={JOB_LINK_MAX_LENGTH} value={draft.link} onChange={(e) => set({ link: e.target.value })} aria-invalid={show('link')} aria-describedby="rs-job-msg" />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="rs-jid">Job ID</label>
                        <input id="rs-jid" ref={(el) => { refs.current.jid = el }} className="field" placeholder="R-10293" maxLength={JOB_REF_MAX_LENGTH} value={draft.jid} onChange={(e) => set({ jid: e.target.value })} aria-invalid={show('jid')} aria-describedby="rs-job-msg" />
                      </div>
                    </div>}
                  </div>
                  {jobExtras && <span id="rs-job-msg" className={show('link') || show('jid') ? 'field-error' : 'field-help'}>{jobHelp}</span>}
                  {!jobExtras && <button type="button" className="link link-tap mt-3" data-more-job onClick={() => setMoreJob(true)}>Add the job link, job ID or description (optional)</button>}
                  {jobExtras && (
                    <div className="mt-4">
                      <label className="field-label" htmlFor="rs-desc">Job description{needs.includes('job_description') ? '' : ' (optional)'}</label>
                      <textarea id="rs-desc" ref={(el) => { refs.current.description = el }} rows={4} className="area leading-6" placeholder="Paste the job description" maxLength={JOB_DESCRIPTION_MAX_LENGTH} value={draft.description} onChange={(e) => set({ description: e.target.value })} aria-invalid={show('description')} />
                      {show('description') ? <span className="field-error">{description.error ?? `${first} needs the job description.`}</span> : <span className="field-help">{needs.includes('job_description') ? `${first} needs this to refer you.` : `Paste it if you have it. It helps ${first} find the right opening.`}</span>}
                    </div>
                  )}
                </section>

                <section aria-labelledby="s-note" className="border-b border-v3-line px-4 py-6 sm:px-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h2 id="s-note" className="t-head">Your note</h2>
                    <div className="seg" role="group" aria-label="Start from a template">
                      {NOTE_KINDS.map((k) => (
                        <button key={k.key} type="button" aria-pressed={draft.kind === k.key && !draft.edited} onClick={() => set({ kind: k.key, edited: false, note: '' })}>{k.label}</button>
                      ))}
                    </div>
                  </div>
                  <label className="sr-only" htmlFor="rs-note">Your note to {first}</label>
                  <textarea id="rs-note" ref={(el) => { refs.current.note = el }} rows={11} maxLength={NOTE_MAX_LENGTH} className="area mt-4 leading-6" value={note} onChange={(e) => set({ note: e.target.value, edited: true })} aria-invalid={show('note')} aria-describedby="rs-note-msg" />
                  <div className="mt-1 flex justify-between gap-4">
                    <span id="rs-note-msg" className={cn(show('note') ? 'field-error' : 'field-help', 'mt-0')}>
                      {show('note')
                        ? hasPlaceholder(note) ? 'Replace the parts in [brackets] before sending.' : `Write at least ${NOTE_MIN_LENGTH} characters.`
                        : draft.edited ? 'Your own words. Pick a template to start again.' : 'The job title fills in as you type. Edit anything.'}
                    </span>
                    <span className="t-meta shrink-0">{NOTE_MAX_LENGTH - note.length} left</span>
                  </div>
                </section>

                <section aria-labelledby="s-resume" className="px-4 py-6 sm:px-6">
                  <h2 id="s-resume" className="t-head">Your resume</h2>
                  <input ref={fileInput} type="file" accept="application/pdf,.pdf" className="hidden" onChange={onResume} />
                  {hasResume ? (
                    <div className="mt-4 flex items-center gap-3 rounded-xl border border-v3-line p-4">
                      <FileText className="size-5 shrink-0 text-v3-mute" strokeWidth={1.75} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="t-strong truncate">{student.resumeFile?.name}</p>
                        <p className="t-meta mt-1">From your profile{student.resumeFile?.date ? `, added ${student.resumeFile.date}` : ''}</p>
                      </div>
                      <button type="button" className="btn-ghost btn-edge" disabled={uploading} onClick={() => fileInput.current?.click()}>{uploading ? 'Uploading…' : 'Change'}</button>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                      <p className="field-error mt-0 min-w-0 flex-1 text-sm">No resume on your profile yet. {first} needs one to refer you.</p>
                      <button type="button" ref={(el) => { refs.current.resume = el }} className="btn-secondary shrink-0" disabled={uploading} onClick={() => fileInput.current?.click()}>{uploading ? 'Uploading…' : 'Upload a resume'}</button>
                    </div>
                  )}
                  {(needs.includes('linkedin') || needs.includes('notice_period')) && (
                    <div className="mt-6 grid gap-4">
                      {needs.includes('linkedin') && (
                        <div>
                          <label className="field-label" htmlFor="rs-linkedin">Your LinkedIn profile</label>
                          <input id="rs-linkedin" ref={(el) => { refs.current.linkedin = el }} type="url" inputMode="url" className="field" placeholder="https://www.linkedin.com/in/you" maxLength={300} value={draft.linkedin} onChange={(e) => set({ linkedin: e.target.value })} aria-invalid={show('linkedin')} />
                          {show('linkedin') && <span className="field-error">{first} needs your LinkedIn profile.</span>}
                        </div>
                      )}
                      {needs.includes('notice_period') && (
                        <div>
                          <label className="field-label" htmlFor="rs-notice">Your notice period</label>
                          <input id="rs-notice" ref={(el) => { refs.current.notice = el }} className="field" placeholder="30 days" maxLength={60} value={draft.notice} onChange={(e) => set({ notice: e.target.value })} aria-invalid={show('notice')} />
                          {show('notice') && <span className="field-error">{first} needs your notice period.</span>}
                        </div>
                      )}
                    </div>
                  )}
                  <p className="t-meta mt-6">{first} may say no. Sending means you agree not to pressure them.</p>
                </section>
              </div>

              <footer className="flex items-center gap-4 border-t border-v3-line px-4 py-3 sm:px-6">
                <p className="t-meta min-w-0 flex-1" aria-live="polite">{hint}</p>
                <button type="submit" className="btn-primary w-36 shrink-0" disabled={!!limitText || sending}>{sending ? 'Sending…' : errorText ? 'Try again' : 'Send request'}</button>
              </footer>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
