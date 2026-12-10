import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, Check, FileText, Loader2, PenLine, Sparkles, Upload } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import {
  detectAndParse,
  matchCompany,
  parseOneSentence,
  type Confidence,
  type ParsedProfile,
} from '@/lib/profileParser'
import { extractPdfText, validatePdfFile } from '@/lib/pdfText'
import { suggestCompanyFromEmail, type CompanySuggestion } from '@/lib/companyGuess'
import { useCompanies } from '@/hooks/useQueryHooks'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'

type Role = 'student' | 'professional' | 'recruiter'

interface ReviewField {
  key: string
  label: string
  value: string
  confidence: Confidence
  existing: string
  choice: 'keep' | 'replace' | 'new'
}

const ROLE_LABELS: Record<Role, string> = {
  student: 'Job Seeker',
  professional: 'Professional',
  recruiter: 'Recruiter',
}

function tenureMonths(start: string, end = ''): string {
  if (!start) return ''
  const [y1, m1] = start.split('-').map(Number)
  const now = new Date()
  const y2 = end ? Number(end.split('-')[0]) : now.getFullYear()
  const m2 = end ? Number(end.split('-')[1]) : now.getMonth() + 1
  const months = (y2 - y1) * 12 + (m2 - m1)
  if (months < 0) return ''
  const y = Math.floor(months / 12)
  const m = months % 12
  return [y ? `${y} yr${y > 1 ? 's' : ''}` : '', m ? `${m} mo` : ''].filter(Boolean).join(' ') || '0 mo'
}

export interface SmartFillProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SmartFill({ open, onOpenChange }: SmartFillProps) {
  const { user } = useAuth()
  const { role, professionals, student, updateProfessional, updateStudent, updateRecruiter } = useApp()
  const { data: companies } = useCompanies()
  const fileRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'pdf' | 'text' | 'line'>('pdf')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pasteText, setPasteText] = useState('')
  const [lineText, setLineText] = useState('')
  const [fields, setFields] = useState<ReviewField[] | null>(null)
  const [companySuggestion, setCompanySuggestion] = useState<CompanySuggestion | null>(null)
  const [fileName, setFileName] = useState('')
  const parsedRef = useRef<ParsedProfile | null>(null)

  const appRole = (role === 'admin' ? 'student' : role) as Role

  const professional = useMemo(
    () => professionals.find((p) => p.id === user?.id),
    [professionals, user?.id],
  )

  const existingValues = useMemo(() => {
    if (appRole === 'professional') {
      return {
        name: professional?.name ?? '',
        company: professional?.company ?? '',
        jobTitle: professional?.designation ?? '',
        summary: professional?.bio ?? '',
        skills: (professional?.skills ?? []).join(', '),
        location: professional?.location ?? '',
        startDate: '',
      }
    }
    if (appRole === 'recruiter') {
      return {
        name: '',
        company: '',
        jobTitle: '',
        summary: '',
        skills: '',
        location: '',
        startDate: '',
      }
    }
    return {
      name: student?.name ?? '',
      company: '',
      jobTitle: student?.headline ?? '',
      summary: '',
      skills: (student?.skills ?? []).join(', '),
      location: student?.location ?? '',
      startDate: '',
    }
  }, [appRole, professional, student])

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

  const reset = () => {
    setFields(null)
    setError(null)
    setPasteText('')
    setLineText('')
    setFileName('')
    setCompanySuggestion(null)
    setBusy(false)
  }

  const handleClose = (next: boolean) => {
    if (!next) reset()
    onOpenChange(next)
  }

  const buildFields = (parsed: ParsedProfile, suggestion: CompanySuggestion | null) => {
    const out: ReviewField[] = []
    const push = (
      key: keyof typeof existingValues,
      label: string,
      value: string | undefined,
      confidence: Confidence | undefined,
    ) => {
      if (!value || !value.trim()) return
      const existing = existingValues[key] ?? ''
      out.push({
        key,
        label,
        value: value.trim(),
        confidence: confidence ?? 'low',
        existing,
        choice: existing ? 'keep' : 'new',
      })
    }

    push('name', appRole === 'student' ? 'Full name' : 'Full name', parsed.fullName?.value, parsed.fullName?.confidence)
    push('jobTitle', appRole === 'student' ? 'Headline / target role' : 'Job title', parsed.jobTitle?.value, parsed.jobTitle?.confidence)
    const companyValue = parsed.company?.value || suggestion?.name
    const companyConfidence: Confidence | undefined = parsed.company
      ? parsed.company.confidence
      : suggestion
        ? 'low'
        : undefined
    push('company', appRole === 'student' ? 'Current company' : 'Company', companyValue, companyConfidence)
    push('summary', 'About / summary', parsed.summary?.value, parsed.summary?.confidence)
    push('location', 'Location', parsed.location?.value, parsed.location?.confidence)

    const skillsValue = parsed.skills?.value.join(', ')
    push('skills', 'Skills', skillsValue, parsed.skills?.confidence)

    if (parsed.education?.value?.length) {
      const composed = parsed.education.value
        .map((e) => [e.school, e.degree, e.startYear ? `${e.startYear}${e.endYear ? `-${e.endYear}` : ''}` : '']
          .filter(Boolean)
          .join(' — '))
        .join('\n')
      out.push({
        key: 'education',
        label: 'Education',
        value: composed,
        confidence: parsed.education.confidence,
        existing: appRole === 'student' ? student?.education?.[0]?.school ?? '' : '',
        choice: appRole === 'student' && student?.education?.length ? 'keep' : 'new',
      })
    }

    if (parsed.startDate?.value) {
      out.push({
        key: 'startDate',
        label: 'Started',
        value: parsed.startDate.value,
        confidence: parsed.startDate.confidence,
        existing: existingValues.startDate,
        choice: existingValues.startDate ? 'keep' : 'new',
      })
    }

    if (!out.length) {
      setError("Couldn't find profile fields in that. Paste a line like “Backend engineer at Infosys, 3 years, Pune” or add details manually.")
      return
    }
    setFields(out)
  }

  const runParse = (text: string, source: 'pdf' | 'text' | 'line') => {
    const suggestion =
      suggestCompanyFromEmail(user?.email, companies ?? []) ?? null
    setCompanySuggestion(suggestion)
    let parsed = source === 'line' ? parseOneSentence(text) : detectAndParse(text)
    if (parsed.company?.value) {
      const m = matchCompany(parsed.company.value, companyNames)
      if (m) {
        parsed = { ...parsed, company: { value: m.name, confidence: m.exact ? 'high' : 'low' } }
      }
    }
    parsedRef.current = parsed
    buildFields(parsed, suggestion)
  }

  const onFile = async (file: File) => {
    setError(null)
    const check = validatePdfFile(file)
    if (!check.ok) {
      setError(check.message)
      return
    }
    setBusy(true)
    setFileName(file.name)
    try {
      const result = await extractPdfText(file)
      if (!result.ok) {
        setError(result.message)
        setFileName('')
        return
      }
      runParse(result.text, 'pdf')
    } catch {
      setError("Couldn't read that. Add it manually or try another file.")
      setFileName('')
    } finally {
      setBusy(false)
    }
  }

  const setChoice = (key: string, choice: ReviewField['choice']) => {
    setFields((prev) =>
      prev ? prev.map((f) => (f.key === key ? { ...f, choice } : f)) : prev,
    )
  }

  const setFieldValue = (key: string, value: string) => {
    setFields((prev) =>
      prev ? prev.map((f) => (f.key === key ? { ...f, value } : f)) : prev,
    )
  }

  const confirmSave = async () => {
    if (!fields || !user) return
    const picked = fields.filter((f) => f.choice !== 'keep')
    if (!picked.length) {
      handleClose(false)
      return
    }
    setBusy(true)
    setError(null)
    const byKey = new Map(picked.map((f) => [f.key, f.value.trim()]))
    try {
      if (appRole === 'professional') {
        const patch: Record<string, unknown> = {}
        if (byKey.has('name')) patch.name = byKey.get('name')
        if (byKey.has('company')) patch.company = byKey.get('company')
        if (byKey.has('jobTitle')) patch.designation = byKey.get('jobTitle')
        if (byKey.has('summary')) patch.bio = byKey.get('summary')
        if (byKey.has('location')) patch.location = byKey.get('location')
        if (byKey.has('skills')) {
          patch.skills = byKey
            .get('skills')!
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        }
        if (byKey.has('startDate')) {
          const months = tenureMonths(byKey.get('startDate')!)
          const years = parseFloat(months) || 0
          if (years) patch.yearsExp = Math.round(years)
        }
        const ok = await updateProfessional(user.id, patch)
        if (!ok) throw new Error('save failed')
      } else if (appRole === 'student') {
        const patch: Record<string, unknown> = {}
        if (byKey.has('name')) patch.name = byKey.get('name')
        if (byKey.has('jobTitle')) {
          patch.headline = byKey.get('jobTitle')
          patch.preferredRoles = [byKey.get('jobTitle')!]
        }
        if (byKey.has('location')) patch.location = byKey.get('location')
        if (byKey.has('skills')) {
          patch.skills = byKey
            .get('skills')!
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        }
        if (byKey.has('education')) {
          const entries = parsedRef.current?.education?.value ?? []
          if (entries.length) {
            patch.education = entries.map((e) => ({
              school: e.school,
              degree: e.degree ?? '',
              period: e.endYear ? String(e.endYear) : e.startYear ? String(e.startYear) : '',
              detail: '',
            }))
          }
        }
        if (byKey.has('startDate')) {
          const months = tenureMonths(byKey.get('startDate')!)
          const years = Math.max(1, Math.round(parseFloat(months) || 0))
          const current = student?.experience ?? []
          if (!current.length) {
            patch.experience = [
              {
                title: byKey.get('jobTitle') || 'Recent role',
                org: byKey.get('company') || '',
                period: `${years} yr${years > 1 ? 's' : ''}`,
                desc: '',
              },
            ]
          }
        }
        const ok = await updateStudent(patch)
        if (!ok) throw new Error('save failed')
      } else {
        const patch: Record<string, unknown> = {}
        if (byKey.has('company')) patch.company_name = byKey.get('company')
        if (byKey.has('jobTitle')) patch.job_title = byKey.get('jobTitle')
        if (Object.keys(patch).length) await Promise.resolve(updateRecruiter(patch))
      }
      toast.success('Profile updated')
      handleClose(false)
    } catch {
      setError("Couldn't save those changes. Nothing was saved — try again or add details manually.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> Smart fill
          </DialogTitle>
          <DialogDescription>
            Fill your {ROLE_LABELS[appRole]} card from a resume or a sentence. Everything stays in your
            browser until you press Confirm.
          </DialogDescription>
        </DialogHeader>

        {!fields && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant={mode === 'pdf' ? 'default' : 'outline'}
                size="sm"
                className="h-11"
                onClick={() => setMode('pdf')}
              >
                <Upload className="mr-1.5 h-4 w-4" /> PDF
              </Button>
              <Button
                type="button"
                variant={mode === 'text' ? 'default' : 'outline'}
                size="sm"
                className="h-11"
                onClick={() => setMode('text')}
              >
                <FileText className="mr-1.5 h-4 w-4" /> Paste
              </Button>
              <Button
                type="button"
                variant={mode === 'line' ? 'default' : 'outline'}
                size="sm"
                className="h-11"
                onClick={() => setMode('line')}
              >
                <PenLine className="mr-1.5 h-4 w-4" /> One line
              </Button>
            </div>

            {mode === 'pdf' && (
              <div className="space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (f) void onFile(f)
                  }}
                />
                <Button
                  type="button"
                  className="h-11 w-full"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  {busy ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Reading…
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" /> Choose a LinkedIn “Save to PDF” or resume (max 10 MB)
                    </>
                  )}
                </Button>
                {fileName && !busy && !error && (
                  <p className="text-xs text-muted-foreground">{fileName}</p>
                )}
                <p className="text-[11px] text-muted-foreground">
                  The file never leaves this device. DOCX isn’t supported yet — export as PDF or use Paste.
                </p>
              </div>
            )}

            {mode === 'text' && (
              <div className="space-y-2">
                <Textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste your bio, resume text, or LinkedIn About section…"
                  className="min-h-[140px] text-sm"
                />
                <Button
                  type="button"
                  className="h-11 w-full"
                  disabled={busy || !pasteText.trim()}
                  onClick={() => runParse(pasteText, 'text')}
                >
                  Read this text
                </Button>
              </div>
            )}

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
                  className="h-11 w-full"
                  disabled={busy || !lineText.trim()}
                  onClick={() => runParse(lineText, 'line')}
                >
                  Fill from this line
                </Button>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="text-xs leading-relaxed text-muted-foreground">{error}</p>
              </div>
            )}
          </div>
        )}

        {fields && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Nothing saves until you press Confirm. Fields marked “Check this” were guessed — review
              them first.
            </p>
            {fields.map((f) => (
              <div key={f.key} className="rounded-xl border border-border/60 p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{f.label}</span>
                  {f.confidence === 'low' && (
                    <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-600">
                      Check this
                    </span>
                  )}
                </div>
                <Input
                  value={f.value}
                  onChange={(e) => setFieldValue(f.key, e.target.value)}
                  className="h-9 text-sm"
                  list={f.key === 'company' ? 'sf-companies' : f.key === 'jobTitle' ? 'sf-roles' : undefined}
                />
                {f.key === 'startDate' && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Tenure: {tenureMonths(f.value) || '—'} (computed, never typed)
                  </p>
                )}
                {f.existing && (
                  <div className="mt-2 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={f.choice === 'keep' ? 'default' : 'outline'}
                      className="h-8 flex-1 text-xs"
                      onClick={() => setChoice(f.key, 'keep')}
                    >
                      Keep current
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={f.choice === 'replace' ? 'default' : 'outline'}
                      className="h-8 flex-1 text-xs"
                      onClick={() => setChoice(f.key, 'replace')}
                    >
                      Replace
                    </Button>
                  </div>
                )}
              </div>
            ))}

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

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <p className="text-xs leading-relaxed text-muted-foreground">{error}</p>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1"
                disabled={busy}
                onClick={() => setFields(null)}
              >
                Back
              </Button>
              <Button
                type="button"
                className={cn('h-11 flex-1')}
                disabled={busy}
                onClick={() => void confirmSave()}
              >
                {busy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Check className="mr-2 h-4 w-4" />
                )}
                Confirm
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
