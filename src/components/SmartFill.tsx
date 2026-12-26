import { Button } from '@/components/ds'
import { profileSavedToast } from '@/lib/profileToast'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Check, FileText, History, Linkedin, Loader2, PenLine, ScanText, Sparkles, Upload } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { WritingAssist } from '@/components/WritingAssist'
import { ReviewLists } from '@/components/smartfill/ReviewLists'
import { ProfessionalStep } from '@/components/smartfill/ProfessionalStep'
import {
  NO_RESULT_MESSAGE,
  applyDraftFields,
  buildProfessionalPatch,
  buildRecruiterPatch,
  buildReview,
  buildStudentPatch,
  buildLanguagesPatch,
  existingValuesFor,
  formatResumeSize,
  isEmptyReview,
  tenureMonths,
  toDraftFields,
  type Choice,
  type ListKey,
  type RecruiterExisting,
  type ReviewState,
} from '@/components/smartfill/review'
import { toast } from 'sonner'
import { trackSmartFill } from '@/lib/tracker'
import { detectAndParse, matchCompany, parseOneSentence, type ParsedProfile } from '@/lib/profileParser'
import { RESUME_ACCEPT, extractResumeText, validateResumeFile } from '@/lib/resumeFile'
import { UNREADABLE_MESSAGE } from '@/lib/pdfText'
import { ocrPdf, type OcrProgress } from '@/lib/pdfOcr'
import { MAX_PARSE_CHARS } from '@/lib/resumeSections'
import { clearDraft, loadDraft, saveDraft, type ImportDraft, type ImportMode } from '@/lib/importDraft'
import { updateUserProfile, uploadResume } from '@/lib/db'
import { linkedInProfileUrl } from '@/lib/linkedinUrl'
import { useOtherRoleLanguages } from '@/hooks/useOtherRoleLanguages'
import { suggestCompanyFromEmail, type CompanySuggestion } from '@/lib/companyGuess'
import { useCompanies } from '@/hooks/useQueryHooks'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { primaryKind } from '@/lib/capabilities'
import type { ProfileKind } from '@/data/constants'

const ROLE_LABELS: Record<ProfileKind, string> = {
  student: 'What I\'m Looking For',
  professional: 'My Work',
  recruiter: 'company',
}

const LINKEDIN_HELP =
  'Open your LinkedIn profile, select the whole page, copy it, and paste it below. We pick out your name, jobs, education and skills.'
const LINKEDIN_KEYS = 'On a computer: Ctrl+A then Ctrl+C on your profile page. On a phone: open LinkedIn in your browser, press and hold any text, tap Select all, then Copy.'
const ACCURACY_LABEL = "I've checked these details and they're accurate"
const RESUME_LABEL = 'Also use this file as my resume'
const DRAFT_DELAY_MS = 500

const MODES: { mode: ImportMode; label: string; icon: typeof Upload }[] = [
  { mode: 'pdf', label: 'PDF or Word', icon: Upload },
  { mode: 'text', label: 'Paste', icon: FileText },
  { mode: 'linkedin', label: 'LinkedIn', icon: Linkedin },
  { mode: 'line', label: 'One line', icon: PenLine },
]

type Step = 'input' | 'review' | 'professional'

export interface SmartFillProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialMode?: ImportMode
  onSaved?: () => void
  recruiterExisting?: RecruiterExisting
  kind?: ProfileKind
}

export function SmartFill({ open, onOpenChange, initialMode, onSaved, recruiterExisting, kind }: SmartFillProps) {
  const { user } = useAuth()
  const { role, accountOrigin, professionals, student, updateProfessional, updateStudent, updateRecruiter, setStudentResume } = useApp()
  const { data: companies } = useCompanies()
  const fileRef = useRef<HTMLInputElement>(null)
  const pasteRef = useRef<HTMLTextAreaElement>(null)
  const [mode, setMode] = useState<ImportMode>(initialMode ?? 'pdf')
  const [step, setStep] = useState<Step>('input')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pasteFallback, setPasteFallback] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [lineText, setLineText] = useState('')
  const [review, setReview] = useState<ReviewState | null>(null)
  const [accurate, setAccurate] = useState(false)
  const [companySuggestion, setCompanySuggestion] = useState<CompanySuggestion | null>(null)
  const [fileName, setFileName] = useState('')
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [scannedFile, setScannedFile] = useState<File | null>(null)
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null)
  const [useAsResume, setUseAsResume] = useState(false)
  const [pendingDraft, setPendingDraft] = useState<ImportDraft | null>(null)
  const [importedTitle, setImportedTitle] = useState('')
  const [linkState, setLinkState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const parsedRef = useRef<ParsedProfile | null>(null)
  const savedRef = useRef(false)
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const appRole: ProfileKind = kind ?? primaryKind(role, accountOrigin) ?? 'student'
  const userId = user?.id

  const otherLanguages = useOtherRoleLanguages(open && appRole !== 'student' ? appRole : null, userId)

  const professional = useMemo(
    () => professionals.find((p) => p.id === userId),
    [professionals, userId],
  )

  const existingValues = useMemo(
    () => existingValuesFor(appRole, professional, student, recruiterExisting),
    [appRole, professional, student, recruiterExisting],
  )

  const roleSuggestions = useMemo(() => {
    const set = new Set<string>()
    for (const p of professionals) if (p.designation) set.add(p.designation)
    if (student?.preferredRoles) for (const r of student.preferredRoles) if (r) set.add(r)
    return Array.from(set).slice(0, 40)
  }, [professionals, student?.preferredRoles])

  const companyNames = useMemo(
    () => (companies ?? []).map((c) => c.name).filter(Boolean),
    [companies],
  )

  useEffect(() => {
    if (open) trackSmartFill('open')
  }, [open])

  useEffect(() => {
    if (!open) return
    setMode(initialMode ?? 'pdf')
    setPendingDraft(userId ? loadDraft(userId, Date.now()) : null)
  }, [open, initialMode, userId])

  const cancelDraftTimer = () => {
    if (draftTimer.current) clearTimeout(draftTimer.current)
    draftTimer.current = null
  }

  useEffect(() => {
    if (step !== 'review' || !review || !userId) return
    const parsed = parsedRef.current
    if (!parsed) return
    cancelDraftTimer()
    draftTimer.current = setTimeout(() => {
      draftTimer.current = null
      saveDraft(userId, { savedAt: Date.now(), mode, parsed, fields: toDraftFields(review) })
    }, DRAFT_DELAY_MS)
    return cancelDraftTimer
  }, [review, step, mode, userId])

  const reset = () => {
    cancelDraftTimer()
    setStep('input')
    setReview(null)
    setAccurate(false)
    setError(null)
    setPasteFallback(false)
    setPasteText('')
    setLineText('')
    setFileName('')
    setResumeFile(null)
    setScannedFile(null)
    setOcrProgress(null)
    setUseAsResume(false)
    setCompanySuggestion(null)
    setImportedTitle('')
    setLinkState('idle')
    setBusy(false)
  }

  const handleClose = (next: boolean) => {
    if (!next) {
      reset()
      if (savedRef.current) {
        savedRef.current = false
        onSaved?.()
      }
    }
    onOpenChange(next)
  }

  const showError = (message: string, offerPaste: boolean) => {
    setError(message)
    setPasteFallback(offerPaste)
  }

  const openReview = (next: ReviewState) => {
    if (isEmptyReview(next)) {
      trackSmartFill('failed', 'nothing found')
      showError(NO_RESULT_MESSAGE, true)
      return false
    }
    trackSmartFill('read', `fields ${next.fields.length}, lists ${next.lists.length}`)
    setError(null)
    setPasteFallback(false)
    setAccurate(false)
    setReview(next)
    setStep('review')
    return true
  }

  const runParse = (text: string, source: 'pdf' | 'text' | 'line', file: File | null = null) => {
    const suggestion = suggestCompanyFromEmail(user?.email, companies ?? []) ?? null
    setCompanySuggestion(suggestion)
    const input = text.slice(0, MAX_PARSE_CHARS)
    let parsed = source === 'line' ? parseOneSentence(input) : detectAndParse(input)
    if (parsed.company?.value) {
      const m = matchCompany(parsed.company.value, companyNames)
      if (m) parsed = { ...parsed, company: { value: m.name, confidence: m.exact ? 'high' : 'low' } }
    }
    parsedRef.current = parsed
    const languages = appRole === 'student' ? undefined : otherLanguages.available ? otherLanguages.items : null
    const ok = openReview(buildReview(parsed, { role: appRole, existing: existingValues, student, suggestion, languages, professional }))
    if (ok && file && appRole === 'student') {
      setResumeFile(file)
      setUseAsResume(!student?.resumeFile)
    }
  }

  const continueDraft = () => {
    if (!pendingDraft) return
    parsedRef.current = pendingDraft.parsed
    setMode(pendingDraft.mode)
    setCompanySuggestion(null)
    setPendingDraft(null)
    try {
      const base = buildReview(pendingDraft.parsed, { role: appRole, existing: existingValues, student, suggestion: null, professional })
      openReview(applyDraftFields(base, pendingDraft.fields))
    } catch {
      if (userId) clearDraft(userId)
      parsedRef.current = null
      showError(NO_RESULT_MESSAGE, true)
    }
  }

  const discardDraft = () => {
    if (userId) clearDraft(userId)
    setPendingDraft(null)
  }

  const onFile = async (file: File) => {
    setError(null)
    setPasteFallback(false)
    setScannedFile(null)
    const check = validateResumeFile(file)
    if (!check.ok) {
      showError(check.message, true)
      return
    }
    setBusy(true)
    setFileName(file.name)
    try {
      const result = await extractResumeText(file)
      if (!result.ok) {
        showError(result.message, true)
        if (result.reason === 'no-text' && check.kind === 'pdf') setScannedFile(file)
        setFileName('')
        return
      }
      runParse(result.text, 'pdf', check.kind === 'pdf' ? file : null)
    } catch {
      showError(UNREADABLE_MESSAGE, true)
      setFileName('')
    } finally {
      setBusy(false)
    }
  }

  const readScanned = async () => {
    const file = scannedFile
    if (!file) return
    setScannedFile(null)
    setError(null)
    setPasteFallback(false)
    setBusy(true)
    setOcrProgress({ page: 0, pages: 0 })
    try {
      const result = await ocrPdf(file, setOcrProgress)
      if (!result.ok) {
        showError(result.message, true)
        return
      }
      runParse(result.text, 'pdf', file)
    } finally {
      setOcrProgress(null)
      setBusy(false)
    }
  }

  const switchToPaste = () => {
    setScannedFile(null)
    setMode('text')
    setError(null)
    setPasteFallback(false)
    requestAnimationFrame(() => pasteRef.current?.focus())
  }

  const updateFields = (key: string, change: { value?: string; choice?: Choice }) => {
    setReview((prev) =>
      prev ? { ...prev, fields: prev.fields.map((f) => (f.key === key ? { ...f, ...change } : f)) } : prev,
    )
  }

  const toggleItem = (key: ListKey, id: string, checked: boolean) => {
    setReview((prev) =>
      prev
        ? {
            ...prev,
            lists: prev.lists.map((row) =>
              row.key === key ? { ...row, items: row.items.map((i) => (i.id === id ? { ...i, checked } : i)) } : row,
            ),
          }
        : prev,
    )
  }

  const finishSaved = () => {
    cancelDraftTimer()
    if (userId) clearDraft(userId)
    savedRef.current = true
    trackSmartFill('saved')
  }

  const saveResume = async (file: File): Promise<boolean> => {
    if (!userId) return false
    const result = await uploadResume(userId, file)
    if (!result) return false
    setStudentResume({
      name: result.name,
      size: formatResumeSize(result.size),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      url: result.url,
    })
    return true
  }

  const saveOtherLanguages = async (r: ReviewState) => {
    if (!otherLanguages.available) return false
    const next = buildLanguagesPatch(r, parsedRef.current, otherLanguages.items)
    if (!next) return false
    if (await otherLanguages.save(next)) return true
    toast.error('Your details were saved, but your languages could not be saved. Add them on your profile.')
    return false
  }

  const confirmSave = async () => {
    if (!review || !userId || !accurate) return
    setBusy(true)
    setError(null)
    try {
      if (appRole === 'professional') {
        const patch = buildProfessionalPatch(review, parsedRef.current, professional)
        if (Object.keys(patch).length) {
          const ok = await updateProfessional(userId, patch)
          if (!ok) throw new Error('save failed')
        }
        const langsSaved = await saveOtherLanguages(review)
        if (Object.keys(patch).length || langsSaved) {
          finishSaved()
          profileSavedToast('Profile updated')
        } else {
          cancelDraftTimer()
          clearDraft(userId)
        }
        setImportedTitle(review.fields.find((f) => f.key === 'jobTitle')?.value.trim() ?? '')
        setStep('professional')
        return
      }
      if (appRole === 'student') {
        const patch = buildStudentPatch(review, parsedRef.current, student)
        const file = useAsResume ? resumeFile : null
        if (!Object.keys(patch).length && !file) {
          handleClose(false)
          return
        }
        const hasPatch = Object.keys(patch).length > 0
        if (hasPatch) {
          const ok = await updateStudent(patch)
          if (!ok) throw new Error('save failed')
          finishSaved()
        }
        const uploaded = file ? await saveResume(file) : true
        if (!uploaded && !hasPatch) {
          setError("The resume upload failed, so nothing was saved. Try again, or untick the resume box.")
          return
        }
        if (!hasPatch) finishSaved()
        if (uploaded) profileSavedToast('Profile updated')
        else toast.error('Your details were saved, but the resume upload failed.')
        handleClose(false)
        return
      } else {
        const patch = buildRecruiterPatch(review)
        if (Object.keys(patch).length) {
          await Promise.resolve(updateRecruiter(patch))
          finishSaved()
        }
        if ((await saveOtherLanguages(review)) && !Object.keys(patch).length) finishSaved()
      }
      profileSavedToast('Profile updated')
      handleClose(false)
    } catch {
      setError("Couldn't save those changes. Nothing was saved — try again or add details manually.")
    } finally {
      setBusy(false)
    }
  }

  const saveProfessionalStep = async (patch: Parameters<typeof updateProfessional>[1]) => {
    if (!userId) return
    if (!Object.keys(patch).length) {
      handleClose(false)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const ok = await updateProfessional(userId, patch)
      if (!ok) throw new Error('save failed')
      savedRef.current = true
      toast.success('Referral details saved')
      handleClose(false)
    } catch {
      setError("Couldn't save those changes. Try again, or skip for now.")
    } finally {
      setBusy(false)
    }
  }

  const fileButton = (
    <Button type="button" className="w-full" disabled={busy} onClick={() => fileRef.current?.click()}>
      {busy ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />{' '}
          {ocrProgress
            ? ocrProgress.page > 0
              ? `Reading page ${ocrProgress.page} of ${ocrProgress.pages} on this device…`
              : 'Getting the scanner ready…'
            : 'Reading…'}
        </>
      ) : (
        <>
          <Upload className="mr-2 h-4 w-4" /> Choose a resume (PDF or Word, max 10 MB)
        </>
      )}
    </Button>
  )

  const pastedLink = useMemo(() => linkedInProfileUrl(pasteText), [pasteText])

  const saveLinkedInLink = async () => {
    if (!pastedLink) return
    setLinkState('saving')
    let ok = false
    try {
      if (appRole === 'student') {
        ok = await updateStudent({ links: { ...(student?.links ?? { github: '', website: '' }), linkedin: pastedLink } })
      } else if (appRole === 'professional') {
        ok = !!userId && (await updateProfessional(userId, { linkedinUrl: pastedLink }))
      } else {
        ok = !!userId && (await updateUserProfile(userId, { linkedin: pastedLink }))
      }
    } catch {
      ok = false
    }
    if (!ok) {
      setLinkState('failed')
      return
    }
    savedRef.current = true
    setPasteText('')
    setMode('linkedin')
    setLinkState('saved')
  }

  const pasteSections = () => {
    setPasteText('')
    setLinkState('idle')
    setMode('linkedin')
    setTimeout(() => pasteRef.current?.focus(), 0)
  }

  const linkNotice = pastedLink && (
    <div role="status" className="space-y-3 rounded-xl border border-border bg-muted/40 p-3 text-sm">
      <p className="leading-relaxed">
        LinkedIn doesn't let other sites open your profile, so we can't read it from the link. We can save{' '}
        <span className="break-all font-medium">{pastedLink}</span> to your profile. To fill the rest, open that profile, select the whole page, copy it, and paste it here.
      </p>
      {linkState === 'failed' && <p className="text-xs text-destructive">Couldn't save your LinkedIn link. Try again.</p>}
      <div className="flex flex-col gap-2">
        <Button type="button" className="w-full" disabled={linkState === 'saving'} onClick={() => void saveLinkedInLink()}>
          {linkState === 'saving' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Linkedin className="mr-2 h-4 w-4" />}
          Save LinkedIn URL & Continue
        </Button>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button type="button" variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload className="mr-2 h-4 w-4" /> Upload LinkedIn PDF
          </Button>
          <Button type="button" variant="secondary" onClick={pasteSections}>
            <FileText className="mr-2 h-4 w-4" /> Paste my copied profile
          </Button>
        </div>
      </div>
    </div>
  )

  const pasteBox = (
    <div className="space-y-2">
      <Textarea
        ref={pasteRef}
        aria-label="Resume or profile text"
        value={pasteText}
        onChange={(e) => {
          setPasteText(e.target.value)
          if (linkState !== 'saving') setLinkState('idle')
        }}
        placeholder="Paste your LinkedIn profile page, resume text or bio here"
        className="min-h-[140px] text-sm"
      />
      {linkState === 'saved' && !pastedLink && (
        <p role="status" className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          LinkedIn link saved. Now copy your whole LinkedIn profile page and paste it here.
        </p>
      )}
      {linkNotice || (
        <Button
          type="button"
          className="w-full"
          disabled={busy || !pasteText.trim()}
          onClick={() => runParse(pasteText, 'text')}
        >
          Read this text
        </Button>
      )}
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> {step === 'professional' ? 'Referral details' : 'Smart fill'}
          </DialogTitle>
          <DialogDescription>
            {step === 'professional'
              ? 'One last step. You can skip it and come back later.'
              : `Fill your ${ROLE_LABELS[appRole]} section from a resume or a sentence. Nothing is saved until you press Save.`}
          </DialogDescription>
        </DialogHeader>

        <input
          ref={fileRef}
          type="file"
          accept={RESUME_ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void onFile(f)
          }}
        />

        {step === 'input' && (
          <div className="space-y-4">
            {pendingDraft && (
              <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
                <p className="flex items-center gap-2 text-sm">
                  <History className="h-4 w-4 shrink-0 text-primary" /> You have an unfinished import on this device.
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <Button type="button" className="flex-1" onClick={continueDraft}>
                    Continue where you left off
                  </Button>
                  <Button type="button" variant="secondary" className="sm:w-28" onClick={discardDraft}>
                    Discard
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MODES.map(({ mode: m, label, icon: Icon }) => (
                <Button
                  key={m}
                  type="button"
                  variant={mode === m ? 'primary' : 'secondary'}
                  size="sm"
                  className="h-9"
                  aria-pressed={mode === m}
                  onClick={() => {
                    setMode(m)
                    setError(null)
                    setPasteFallback(false)
                    setScannedFile(null)
                    if (m === 'pdf' && !busy) fileRef.current?.click()
                  }}
                >
                  <Icon className="mr-1.5 h-4 w-4" /> {label}
                </Button>
              ))}
            </div>

            {mode === 'pdf' && (
              <div className="space-y-2">
                {fileButton}
                {fileName && !busy && !error && <p className="text-xs text-muted-foreground">{fileName}</p>}
                <p className="text-[11px] text-muted-foreground">
                  The file is read on this device. It is only uploaded if you choose to use it as your resume.
                </p>
              </div>
            )}

            {mode === 'linkedin' && (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed">{LINKEDIN_HELP}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">{LINKEDIN_KEYS}</p>
                {pasteBox}
                <p className="text-xs text-muted-foreground">Have your LinkedIn PDF instead? Upload it here.</p>
                {fileButton}
              </div>
            )}

            {mode === 'text' && pasteBox}

            {mode === 'line' && (
              <div className="space-y-2">
                <Input
                  value={lineText}
                  onChange={(e) => setLineText(e.target.value)}
                  placeholder="Backend engineer at Infosys, 3 years, Pune"
                  className="h-11"
                />
                <Button
                  type="button"
                  className="w-full"
                  disabled={busy || !lineText.trim()}
                  onClick={() => runParse(lineText, 'line')}
                >
                  Fill from this line
                </Button>
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="flex flex-1 items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                    <p className="text-xs leading-relaxed text-foreground">{error}</p>
                  </div>
                  {pasteFallback && mode !== 'text' && mode !== 'linkedin' && (
                    <Button type="button" className="shrink-0" onClick={switchToPaste}>
                      <FileText className="mr-1.5 h-4 w-4" aria-hidden />
                      Paste resume text
                    </Button>
                  )}
                </div>
                {scannedFile && mode === 'pdf' && (
                  <div className="mt-3 space-y-1">
                    <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={readScanned}>
                      <ScanText className="mr-1.5 h-4 w-4" aria-hidden />
                      Read scanned PDF on this device
                    </Button>
                    <p className="text-[11px] text-muted-foreground">
                      Downloads about 7 MB the first time and can take up to a minute.
                    </p>
                  </div>
                )}
                {pasteFallback && (
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    Your file stays on this device. Nothing is saved until you press Save.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {step === 'review' && review && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Nothing saves until you press Save. Fields marked “Check this” were guessed — review them first.
            </p>
            {review.fields.map((f) => {
              const assist = (f.key === 'jobTitle' && appRole === 'student') || f.key === 'summary'
              return (
                <div key={f.key} className="rounded-xl border border-border/60 p-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor={`sf-field-${f.key}`} className="text-xs font-semibold">{f.label}</label>
                    <div className="flex items-center gap-1">
                      {f.confidence === 'low' && (
                        <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-600">
                          Check this
                        </span>
                      )}
                      {assist && <WritingAssist value={f.value} onApply={(v) => updateFields(f.key, { value: v })} />}
                    </div>
                  </div>
                  {f.key === 'summary' ? (
                    <Textarea
                      id={`sf-field-${f.key}`}
                      value={f.value}
                      onChange={(e) => updateFields(f.key, { value: e.target.value })}
                      className="min-h-[88px] text-sm"
                    />
                  ) : (
                    <Input
                      id={`sf-field-${f.key}`}
                      value={f.value}
                      onChange={(e) => updateFields(f.key, { value: e.target.value })}
                      className="h-11 text-sm"
                      list={f.key === 'company' ? 'sf-companies' : f.key === 'jobTitle' ? 'sf-roles' : undefined}
                    />
                  )}
                  {f.key === 'startDate' && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Tenure: {tenureMonths(f.value) || '—'} (computed, never typed)
                    </p>
                  )}
                  {f.existing && (
                    <>
                      <p className="mt-2 truncate text-[11px] text-muted-foreground">Current: {f.existing}</p>
                      <div role="group" aria-label={`${f.label}: keep or replace`} className="mt-1.5 flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={f.choice === 'keep' ? 'primary' : 'secondary'}
                          className="flex-1"
                          aria-pressed={f.choice === 'keep'}
                          onClick={() => updateFields(f.key, { choice: 'keep' })}
                        >
                          Keep current
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={f.choice === 'replace' ? 'primary' : 'secondary'}
                          className="flex-1"
                          aria-pressed={f.choice === 'replace'}
                          onClick={() => updateFields(f.key, { choice: 'replace' })}
                        >
                          Replace
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}

            <ReviewLists lists={review.lists} onToggle={toggleItem} />

            <datalist id="sf-companies">
              {companyNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <datalist id="sf-roles">
              {roleSuggestions.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>

            {companySuggestion && (
              <p className="text-[11px] text-muted-foreground">
                Company suggested from your email domain — marked “Self-declared”.
              </p>
            )}

            {appRole === 'student' && resumeFile && (
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border/60 p-3">
                <input
                  type="checkbox"
                  checked={useAsResume}
                  onChange={(e) => setUseAsResume(e.target.checked)}
                  aria-label={RESUME_LABEL}
                  aria-describedby="sf-resume-detail"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">{RESUME_LABEL}</span>
                  <span id="sf-resume-detail" className="block break-words text-xs text-muted-foreground">
                    {student?.resumeFile?.name
                      ? `This replaces your current resume (${student.resumeFile.name}).`
                      : resumeFile.name}
                  </span>
                </span>
              </label>
            )}

            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-muted/40 p-3">
              <input
                type="checkbox"
                checked={accurate}
                onChange={(e) => setAccurate(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span className="text-sm">{ACCURACY_LABEL}</span>
            </label>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <p className="text-xs leading-relaxed text-muted-foreground">{error}</p>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                disabled={busy}
                onClick={() => {
                  cancelDraftTimer()
                  setReview(null)
                  setStep('input')
                  setError(null)
                }}
              >
                Back
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={busy || !accurate}
                onClick={() => void confirmSave()}
              >
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                Save
              </Button>
            </div>
          </div>
        )}

        {step === 'professional' && (
          <>
            <ProfessionalStep
              existingPositions={professional?.openPositions ?? []}
              existingPolicy={professional?.referralPolicy ?? ''}
              importedTitle={importedTitle}
              busy={busy}
              onSave={(patch) => void saveProfessionalStep(patch)}
              onSkip={() => handleClose(false)}
            />
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <p className="text-xs leading-relaxed text-muted-foreground">{error}</p>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
