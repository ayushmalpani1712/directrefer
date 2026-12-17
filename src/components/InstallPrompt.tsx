import { useCallback, useEffect, useState } from 'react'
import { Download, Plus, Share, X } from 'lucide-react'
import { Button, Modal } from '@/components/ds'
import { useAuth } from '@/context/AuthContext'
import {
  capturedInstallPrompt, clearCapturedInstallPrompt, installEligible, iosInstallMode,
  readInstallState, snoozeInstall, INSTALLED_KEY,
} from '@/lib/install'

export function InstallPrompt() {
  const { user } = useAuth()
  const [visible, setVisible] = useState(false)
  const [iosSteps, setIosSteps] = useState(false)
  const [installing, setInstalling] = useState(false)
  const ios = iosInstallMode(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)

  useEffect(() => {
    if (!user) { setVisible(false); return }
    if (!installEligible(readInstallState(true))) return
    if (ios === 'other-browser') return
    let timer: number | undefined
    const reveal = () => { timer = window.setTimeout(() => setVisible(true), 4000) }
    if (ios === 'safari' || capturedInstallPrompt()) reveal()
    window.addEventListener('dr:installable', reveal)
    return () => {
      window.removeEventListener('dr:installable', reveal)
      if (timer) window.clearTimeout(timer)
    }
  }, [user, ios])

  const notNow = useCallback(() => {
    snoozeInstall()
    setVisible(false)
    setIosSteps(false)
  }, [])

  const install = useCallback(async () => {
    if (ios === 'safari') { setIosSteps(true); return }
    const evt = capturedInstallPrompt()
    if (!evt) { setVisible(false); return }
    setInstalling(true)
    try {
      await evt.prompt()
      const { outcome } = await evt.userChoice
      if (outcome === 'accepted') {
        try { localStorage.setItem(INSTALLED_KEY, 'true') } catch { void 0 }
        setVisible(false)
      } else {
        notNow()
      }
    } finally {
      clearCapturedInstallPrompt()
      setInstalling(false)
    }
  }, [ios, notNow])

  if (!visible) return null

  return (
    <>
      {!iosSteps && <div className="pointer-events-none fixed inset-x-0 bottom-[calc(80px+env(safe-area-inset-bottom,0px))] z-[90] px-4 md:bottom-6">
        <div
          role="region"
          aria-label="Install DirectRefer"
          className="pointer-events-auto mx-auto flex max-w-md items-center gap-3 rounded-card border border-[hsl(var(--surface-border))] bg-card p-4 shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-200"
        >
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Download className="size-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-body-sm font-semibold text-foreground">Install DirectRefer</p>
            <p className="text-xs text-muted-foreground">Open it from your home screen and get alerts.</p>
          </div>
          <Button size="sm" onClick={install} loading={installing}>Install</Button>
          <button
            type="button"
            onClick={notNow}
            aria-label="Not now"
            className="focus-ring tap-target relative -mr-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-[hsl(var(--surface-hover))] hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </div>}
      <Modal open={iosSteps} onOpenChange={(o) => { if (!o) notNow() }} size="sm" title="Add to Home Screen" description="In Safari on your iPhone or iPad:">
        <ol className="space-y-3 text-body-sm text-muted-foreground">
          <li className="flex items-start gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">1</span>
            <span>Tap <strong className="text-foreground">Share</strong> <Share className="-mt-0.5 inline size-3.5 text-primary" aria-hidden /> in the toolbar.</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">2</span>
            <span>Choose <strong className="text-foreground">Add to Home Screen</strong> <Plus className="-mt-0.5 inline size-3.5 text-primary" aria-hidden />.</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">3</span>
            <span>Tap <strong className="text-foreground">Add</strong>.</span>
          </li>
        </ol>
        <Button variant="secondary" className="mt-6 w-full" onClick={() => { setIosSteps(false); setVisible(false); snoozeInstall() }}>Done</Button>
      </Modal>
    </>
  )
}
