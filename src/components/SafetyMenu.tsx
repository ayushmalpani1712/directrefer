import { useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ds'
import { useAuth } from '@/context/AuthContext'
import { blockUser } from '@/lib/blocks'
import { checkRateLimit, checkServerRateLimit } from '@/lib/rateLimit'
import { cn } from '@/lib/utils'

export const REPORT_REASONS = ['Spam or fake profile', 'Does not work at the stated company', 'Inappropriate messages', 'Other'] as const
export const REPORT_DETAIL_MAX = 500

export function SafetyMenu({ targetId, targetName, className }: { targetId: string; targetName: string; className?: string }) {
  const { user } = useAuth()
  const [mode, setMode] = useState<'report' | 'block' | null>(null)
  const [reason, setReason] = useState('')
  const [detail, setDetail] = useState('')
  const [busy, setBusy] = useState(false)
  if (!user?.id || !targetId || user.id === targetId) return null
  const name = targetName.trim() || 'this person'
  const close = () => { setMode(null); setReason(''); setDetail('') }

  const report = async () => {
    if (!reason || busy) return
    if (!checkRateLimit('report-submit', 3, 300_000) || !await checkServerRateLimit('report', 3, 300)) {
      toast.error('Too many reports. Wait 5 minutes and try again.')
      return
    }
    setBusy(true)
    const { createReport } = await import('@/lib/db')
    const ok = await createReport(targetId, reason, detail.trim().slice(0, REPORT_DETAIL_MAX)).catch(() => false)
    setBusy(false)
    if (!ok) { toast.error('That did not send. Check your connection and try again.'); return }
    toast.success('We have received your report.')
    close()
  }
  const block = async () => {
    if (busy) return
    setBusy(true)
    const ok = await blockUser(user.id, targetId)
    setBusy(false)
    if (!ok) { toast.error('That did not save. Check your connection and try again.'); return }
    toast.success(`${name} is blocked. You can undo this in Settings.`)
    close()
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" data-safety-menu aria-label={`More options for ${name}`} className={cn('inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:size-10', className)}>
            <MoreHorizontal className="size-4" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setMode('report')}>Report</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setMode('block')}>Block</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={mode === 'report'} onOpenChange={(o) => { if (!o) close() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Report {name}</DialogTitle>
            <DialogDescription>Only our team sees this. {name} is not told who reported them.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-2" role="radiogroup" aria-label="Reason">
              {REPORT_REASONS.map((r) => (
                <button key={r} type="button" role="radio" aria-checked={reason === r} onClick={() => setReason(r)} className={cn('min-h-11 rounded-md border px-3 py-2 text-left text-sm transition-colors', reason === r ? 'border-foreground text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
                  {r}
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="report-detail" className="sr-only">Details</label>
              <textarea id="report-detail" rows={3} maxLength={REPORT_DETAIL_MAX} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={reason === 'Other' ? 'Tell us what happened' : 'Details (optional)'} className="w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" />
              <p className="mt-1 text-right font-mono text-xs tabular-nums text-muted-foreground">{detail.length}/{REPORT_DETAIL_MAX}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="danger" onClick={report} disabled={busy || !reason || (reason === 'Other' && !detail.trim())}>{busy ? 'Sending…' : 'Send report'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mode === 'block'} onOpenChange={(o) => { if (!o) close() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Block {name}?</DialogTitle>
            <DialogDescription>You will not see each other in lists, and neither of you can send the other a request or a message. Requests between you are closed. Nothing is deleted, and {name} is not told.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="danger" onClick={block} disabled={busy}>{busy ? 'Blocking…' : 'Block'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
