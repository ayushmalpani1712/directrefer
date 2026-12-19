import { useCallback, useEffect, useState } from 'react'
import { BadgeCheck, Clock, ExternalLink, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { ListSkeleton } from '@/components/ui/skeleton'
import { Button, Field, Modal, TextArea } from '@/components/ds'
import { logAdminAction } from '@/lib/log'
import { safeHref } from '@/lib/safeHref'
import {
  adminReviewVerification, fetchVerificationQueue, flagLabel,
  type AdminVerificationAction, type QueueItem, type VerificationStatus,
} from '@/lib/verification'

const STATUS: Record<VerificationStatus, { label: string; className: string }> = {
  pending_review: { label: 'Waiting', className: 'border-amber-500/25 bg-amber-500/10 text-amber-600' },
  needs_info: { label: 'Asked for more', className: 'border-sky-500/25 bg-sky-500/10 text-sky-600' },
  active: { label: 'Active', className: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600' },
  rejected: { label: 'Rejected', className: 'border-rose-500/25 bg-rose-500/10 text-rose-600' },
  expired: { label: 'Expired', className: 'border-border bg-muted/50 text-muted-foreground' },
  revoked: { label: 'Removed', className: 'border-rose-500/25 bg-rose-500/10 text-rose-600' },
}

const NOTE_ACTIONS: Record<Exclude<AdminVerificationAction, 'approve'>, { title: string; confirm: string; done: string }> = {
  reject: { title: 'Reject this verification', confirm: 'Reject', done: 'Rejected' },
  needs_info: { title: 'Ask for more information', confirm: 'Send question', done: 'Question sent' },
  revoke: { title: 'Remove this verification', confirm: 'Remove', done: 'Removed' },
}

const day = (value: string | null) =>
  value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''

export function VerificationQueue() {
  const [items, setItems] = useState<QueueItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [pending, setPending] = useState<{ item: QueueItem; action: Exclude<AdminVerificationAction, 'approve'> } | null>(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      setItems(await fetchVerificationQueue())
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const decide = async (item: QueueItem, action: AdminVerificationAction, text?: string) => {
    setBusyId(item.id)
    const result = await adminReviewVerification(item.id, action, text)
    setBusyId(null)
    if (!result.ok) {
      toast.error(result.message)
      return false
    }
    toast.success(action === 'approve' ? 'Approved' : NOTE_ACTIONS[action].done)
    void logAdminAction(`verification_${action}`, item.id, { level: item.level })
    void load()
    return true
  }

  const openNote = (item: QueueItem, action: Exclude<AdminVerificationAction, 'approve'>) => {
    setNote('')
    setNoteError(null)
    setPending({ item, action })
  }

  const confirmNote = async () => {
    if (!pending) return
    const text = note.trim()
    if (!text) {
      setNoteError('Write a short note the person will see.')
      return
    }
    if (await decide(pending.item, pending.action, text)) setPending(null)
  }

  if (failed) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-sm">We could not load the verification queue.</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => void load()}>Try again</Button>
        </CardContent>
      </Card>
    )
  }
  if (items === null) return <ListSkeleton count={4} />

  const waiting = items.filter((i) => i.status === 'pending_review' || i.status === 'needs_info')
  const decided = items.filter((i) => i.status !== 'pending_review' && i.status !== 'needs_info')

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">Work verification</h3>
          <p className="mt-0.5 text-[13px] text-muted-foreground tabular">{waiting.length} waiting, {decided.length} decided</p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => void load()}>Refresh</Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Work emails with a matching company are approved automatically. Only mismatches, repeated addresses and profile reviews come here.
      </p>

      {waiting.length === 0 && (
        <Card>
          <CardContent className="flex items-center justify-center p-8">
            <div className="text-center">
              <BadgeCheck className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">Nothing is waiting for review.</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {[...waiting, ...decided].map((item) => {
          const href = safeHref(item.profile_url)
          const busy = busyId === item.id
          const open = item.status === 'pending_review' || item.status === 'needs_info'
          return (
            <Card key={item.id} className={open ? 'border-amber-500/20' : ''}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold">{item.full_name}</span>
                    <Badge variant="outline">{item.level === 'work_email' ? 'Work email' : 'Profile review'}</Badge>
                    <Badge variant="outline" className={STATUS[item.status].className}>{STATUS[item.status].label}</Badge>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{item.email}</div>
                  <dl className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                    {item.company_domain && (
                      <div className="flex gap-2"><dt className="text-muted-foreground">Email domain</dt><dd className="min-w-0 break-all font-medium">@{item.company_domain}</dd></div>
                    )}
                    <div className="flex gap-2"><dt className="text-muted-foreground">Profile company</dt><dd className="min-w-0 break-words font-medium">{item.company_name || 'Not filled in'}</dd></div>
                    {item.expires_at && item.status === 'active' && (
                      <div className="flex gap-2"><dt className="text-muted-foreground">Valid until</dt><dd className="font-medium">{day(item.expires_at)}</dd></div>
                    )}
                  </dl>
                  {item.flags.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {item.flags.map((flag) => (
                        <li key={flag} className="text-xs font-medium text-amber-600 dark:text-amber-400">{flagLabel(flag)}</li>
                      ))}
                    </ul>
                  )}
                  {item.user_note && (
                    <p className="mt-2 break-words rounded-lg bg-muted/40 p-2 text-xs"><span className="text-muted-foreground">Their note: </span>{item.user_note}</p>
                  )}
                  {item.admin_note && (
                    <p className="mt-2 break-words rounded-lg bg-muted/40 p-2 text-xs"><span className="text-muted-foreground">Reviewer note: </span>{item.admin_note}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {item.level === 'profile_review' && href && (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline">
                        <ExternalLink className="h-3 w-3" /> Open LinkedIn profile
                      </a>
                    )}
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{day(item.created_at)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Saving" />}
                  {open && (
                    <Button variant="secondary" size="sm" className="border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10" disabled={busy} onClick={() => void decide(item, 'approve')}>
                      Approve
                    </Button>
                  )}
                  {item.status === 'pending_review' && (
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => openNote(item, 'needs_info')}>Ask for more</Button>
                  )}
                  {open && (
                    <Button variant="secondary" size="sm" className="border-rose-500/30 text-rose-600 hover:bg-rose-500/10" disabled={busy} onClick={() => openNote(item, 'reject')}>
                      Reject
                    </Button>
                  )}
                  {item.status === 'active' && (
                    <Button variant="secondary" size="sm" disabled={busy} onClick={() => openNote(item, 'revoke')}>Remove</Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Modal
        open={pending !== null}
        onOpenChange={(isOpen) => { if (!isOpen) setPending(null) }}
        title={pending ? NOTE_ACTIONS[pending.action].title : ''}
        description={pending ? `${pending.item.full_name} gets a notification with your note.` : undefined}
        footer={
          <Button variant={pending?.action === 'needs_info' ? 'primary' : 'danger'} onClick={() => void confirmNote()} disabled={busyId !== null} className="w-full sm:w-auto">
            {pending ? NOTE_ACTIONS[pending.action].confirm : ''}
          </Button>
        }
      >
        <Field label="Note the person will see" error={noteError}>
          {(control) => <TextArea {...control} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
      </Modal>
    </div>
  )
}
