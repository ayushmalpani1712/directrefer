import { useState } from 'react'
import { Button, Modal } from '@/components/ds'
import { DECLINE_REASONS, declineFeedback } from '@/data/constants'
import { cn } from '@/lib/utils'

export function DeclineDialog({ open, name, busy = false, onCancel, onConfirm }: {
  open: boolean
  name?: string
  busy?: boolean
  onCancel: () => void
  onConfirm: (reason: string | undefined) => void
}) {
  const [reason, setReason] = useState('')
  const close = () => { setReason(''); onCancel() }
  return (
    <Modal
      open={open}
      onOpenChange={(o) => { if (!o) close() }}
      title={`Decline ${name || 'this request'}?`}
      description="Tap a reason so the candidate knows why. It is optional."
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={() => { onConfirm(reason || undefined); setReason('') }}>Decline</Button>
        </>
      }
    >
      <div role="group" aria-label="Reason" className="flex flex-wrap gap-2">
        {DECLINE_REASONS.map((x) => {
          const on = reason === x.value
          return (
            <button
              key={x.value}
              type="button"
              aria-pressed={on}
              onClick={() => setReason(on ? '' : x.value)}
              className={cn(
                'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                on ? 'border-primary bg-primary text-primary-foreground' : 'border-[hsl(var(--surface-border))] bg-card text-foreground hover:bg-[hsl(var(--surface-hover))]',
              )}
            >
              {x.label}
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {reason ? `The candidate will see: “${declineFeedback(reason)}”` : 'With no reason, the candidate only sees that the request was declined.'}
      </p>
    </Modal>
  )
}
