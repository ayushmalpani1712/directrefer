import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Switch } from '@/components/ui/switch'
import { currentPushSubscription, disablePush, enablePush, pushSupport, readPushEnv, type PushSupport } from '@/lib/push'

const HINT: Record<Exclude<PushSupport, 'ready'>, string> = {
  unsupported: 'This browser can’t receive push notifications.',
  'install-first': 'On iPhone and iPad, add DirectRefer to your Home Screen first, then turn this on from the app.',
  blocked: 'Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.',
  'not-configured': 'Push isn’t switched on for DirectRefer yet.',
}

export function PushToggle({ userId }: { userId?: string }) {
  const [support, setSupport] = useState<PushSupport>(() => pushSupport(readPushEnv()))
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    void currentPushSubscription().then((s) => { if (alive) setOn(!!s) }).catch(() => {})
    return () => { alive = false }
  }, [])

  const toggle = async (next: boolean) => {
    if (!userId || busy) return
    setBusy(true)
    try {
      if (next) {
        const result = await enablePush(userId)
        if (result === 'enabled') { setOn(true); toast.success('Push notifications are on for this device') }
        else if (result === 'denied') { setSupport(pushSupport(readPushEnv())); toast.error('Notifications weren’t allowed') }
        else if (result === 'not-saved') toast.error('Couldn’t save this device. Try again later.')
        else toast.error('Couldn’t turn on push notifications')
      } else {
        const ok = await disablePush()
        setOn(false)
        if (ok) toast.success('Push notifications are off for this device')
        else toast.error('Turned off here, but couldn’t remove this device from your account. Try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  const hint = support === 'ready' ? 'Get referral updates and messages even when DirectRefer is closed.' : HINT[support]
  return (
    <div className="flex min-w-0 items-center justify-between gap-4 py-3.5 sm:py-4">
      <div className="min-w-0 flex-1">
        <div id="push-toggle-label" className="text-sm font-medium">Push notifications on this device</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>
      </div>
      <Switch
        aria-labelledby="push-toggle-label"
        checked={on}
        disabled={busy || !userId || (support !== 'ready' && !on)}
        onCheckedChange={(v) => void toggle(v)}
        className="h-6 w-11 shrink-0 data-[state=checked]:bg-primary"
      />
    </div>
  )
}
