import { Button } from '@/components/ds'
import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { Cookie } from 'lucide-react'
import { COOKIE_SUMMARY_PARTS } from '@/data/storage'
import { hasCookieDecision, setCookieConsent } from '@/lib/cookie-consent'
import { captureUTMFromURL, storeUTMParams } from '@/lib/analytics'

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!hasCookieDecision()) {
      setVisible(true)
    }
  }, [])

  if (!visible) return null

  const accept = () => {
    setCookieConsent(true)
    storeUTMParams(captureUTMFromURL())
    setVisible(false)
  }

  const reject = () => {
    setCookieConsent(false)
    setVisible(false)
  }

  return (
    <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom,0px))] z-30 border-t border-border bg-card px-4 py-4 shadow-[0_-8px_24px_rgba(0,0,0,0.25)] sm:px-6 md:bottom-0 [[data-action-bar]_&]:bottom-[calc(130px+env(safe-area-inset-bottom,0px))] md:[[data-action-bar]_&]:bottom-[66px]">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
          <div className="text-sm text-muted-foreground">
            <p>{COOKIE_SUMMARY_PARTS[0]}</p>
            <p>
              {COOKIE_SUMMARY_PARTS[1]}
              <Link to="/cookies" className="ml-1 underline hover:text-foreground">Learn more about cookies</Link>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="ghost" onClick={reject} className="h-9 px-3.5">Reject</Button>
          <Button size="sm" onClick={accept} className="h-9 px-3.5">Accept</Button>
        </div>
      </div>
    </div>
  )
}
