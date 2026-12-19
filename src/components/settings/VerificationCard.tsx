import { useCallback, useEffect, useState } from 'react'
import { Building2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, Field, Modal, TextArea, TextInput } from '@/components/ds'
import { cn } from '@/lib/utils'
import {
  fetchMyVerifications, requestProfileReview, sendWorkEmailCode, submitWorkEmailCode, summariseVerification, verificationCopy,
  type VerificationCopy, type VerificationLevel, type VerificationRecord,
} from '@/lib/verification'

const TONE: Record<VerificationCopy['tone'], string> = {
  good: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  warn: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  neutral: 'border-border bg-muted/50 text-muted-foreground',
}

function Tile({ title, copy, busy, onAction }: { title: string; copy: VerificationCopy; busy?: boolean; onAction?: () => void }) {
  return (
    <div className={cn('min-w-0 rounded-xl border p-4', copy.tone === 'good' ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-muted')}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        <Badge variant="outline" className={TONE[copy.tone]}>{copy.chip}</Badge>
      </div>
      <p className="mt-2 break-words text-xs leading-relaxed text-muted-foreground">{copy.body}</p>
      {copy.action && onAction && (
        <Button variant="secondary" size="sm" className="mt-3 w-full sm:w-auto" onClick={onAction} disabled={busy}>
          {copy.action}
        </Button>
      )}
    </div>
  )
}

function WorkEmailDialog({ open, onOpenChange, userId, onDone }: { open: boolean; onOpenChange: (open: boolean) => void; userId: string; onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setEmail('')
      setCode('')
      setSent(false)
      setError(null)
      setNote(null)
    }
  }, [open])

  const send = async () => {
    const value = email.trim()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
      setError('Enter your full work email address.')
      return
    }
    setBusy(true)
    setError(null)
    const result = await sendWorkEmailCode(value)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setSent(true)
    setNote(result.message)
  }

  const check = async () => {
    if (code.length !== 6) {
      setError('Enter the 6-digit code.')
      return
    }
    setBusy(true)
    setError(null)
    const result = await submitWorkEmailCode(userId, code)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    if (result.review) toast.message(result.message)
    else toast.success(result.message)
    onDone()
    onOpenChange(false)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Verify your work email"
      description="We send a 6-digit code to your company email. We keep only the domain, not the address."
      footer={
        sent ? (
          <Button onClick={check} disabled={busy || code.length !== 6} className="w-full sm:w-auto">
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Check code
          </Button>
        ) : (
          <Button onClick={send} disabled={busy || !email.trim()} className="w-full sm:w-auto">
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Send code
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <Field label="Work email" error={!sent ? error : null} hint={sent ? note : 'Use your company address, not Gmail or another personal one.'}>
          {(control) => (
            <TextInput {...control} type="email" inputMode="email" autoComplete="email" placeholder="name@company.com" value={email} disabled={sent || busy} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        {sent && (
          <Field label="6-digit code" error={error} hint="The code works for 10 minutes. Check spam if you do not see it.">
            {(control) => (
              <TextInput {...control} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} disabled={busy} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="text-center font-mono text-lg tracking-[0.3em]" />
            )}
          </Field>
        )}
        {sent && (
          <button type="button" className="text-xs font-medium text-primary underline-offset-2 hover:underline" onClick={() => { setSent(false); setCode(''); setError(null); setNote(null) }}>
            Use a different email
          </button>
        )}
      </div>
    </Modal>
  )
}

function ProfileReviewDialog({ open, onOpenChange, question, onDone }: { open: boolean; onOpenChange: (open: boolean) => void; question: string | null; onDone: () => void }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setNote('')
      setError(null)
    }
  }, [open])

  const send = async () => {
    setBusy(true)
    setError(null)
    const result = await requestProfileReview(note)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    toast.success(result.message)
    onDone()
    onOpenChange(false)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Ask for a profile review"
      description="A reviewer compares the LinkedIn link on your profile with your DirectRefer profile. The badge says Profile reviewed. It does not claim your current employer."
      footer={
        <Button onClick={send} disabled={busy} className="w-full sm:w-auto">
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Send to a reviewer
        </Button>
      }
    >
      <div className="space-y-4">
        {question && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-relaxed">
            <div className="font-medium text-foreground">The reviewer asked</div>
            <p className="mt-1 break-words text-muted-foreground">{question}</p>
          </div>
        )}
        <Field label="Note for the reviewer (optional)" error={error} hint="For example, why you do not have a company mailbox. Up to 500 characters.">
          {(control) => <TextArea {...control} rows={3} maxLength={500} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />}
        </Field>
      </div>
    </Modal>
  )
}

export function VerificationCard({ userId, role, signInMethod, onChanged }: { userId: string; role: string; signInMethod: string | null; onChanged?: () => void }) {
  const [records, setRecords] = useState<VerificationRecord[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [dialog, setDialog] = useState<VerificationLevel | null>(null)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      setRecords(await fetchMyVerifications(userId))
    } catch {
      setFailed(true)
    }
  }, [userId])

  useEffect(() => { void load() }, [load])

  const done = () => {
    void load()
    onChanged?.()
  }

  const work = summariseVerification(records ?? [], 'work_email')
  const review = summariseVerification(records ?? [], 'profile_review')

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-primary" /> Work verification
          </CardTitle>
          <CardDescription>Optional. Each badge on your profile says exactly what was checked.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {failed ? (
            <div className="rounded-xl border border-muted p-4">
              <p className="text-sm">We could not load your verification status.</p>
              <Button variant="secondary" size="sm" className="mt-3" onClick={() => void load()}>Try again</Button>
            </div>
          ) : records === null ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading your verification status
            </div>
          ) : (
            <>
              <Tile
                title="Account"
                copy={{
                  chip: 'Confirmed',
                  tone: 'good',
                  body: signInMethod === 'email' || !signInMethod ? 'You confirmed the email address you sign in with.' : `You sign in with ${signInMethod}.`,
                  action: null,
                }}
              />
              <Tile title="Work email" copy={verificationCopy('work_email', work)} onAction={() => setDialog('work_email')} />
              {role === 'professional' && (
                <Tile title="Profile review" copy={verificationCopy('profile_review', review)} onAction={() => setDialog('profile_review')} />
              )}
            </>
          )}
        </CardContent>
      </Card>
      <WorkEmailDialog open={dialog === 'work_email'} onOpenChange={(open) => setDialog(open ? 'work_email' : null)} userId={userId} onDone={done} />
      <ProfileReviewDialog
        open={dialog === 'profile_review'}
        onOpenChange={(open) => setDialog(open ? 'profile_review' : null)}
        question={review.state === 'needs_info' ? review.record?.admin_note ?? null : null}
        onDone={done}
      />
    </>
  )
}
