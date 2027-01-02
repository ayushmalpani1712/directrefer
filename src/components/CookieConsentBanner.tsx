import { Button } from '@/components/ds'
import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { COOKIE_SHORT } from '@/data/storage'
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
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3 sm:px-6 sm:py-4 max-md:[body:has([data-bottom-nav])_&]:bottom-[calc(64px+env(safe-area-inset-bottom,0px))] max-md:[body:has([data-bottom-nav])_&]:pb-3">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <p className="text-[13px] leading-5 text-muted-foreground sm:text-sm">
          {COOKIE_SHORT}
          <Link to="/cookies" className="tap-target ml-1 underline hover:text-foreground" aria-label="Learn more about cookies">Learn more</Link>
        </p>
        <div className="flex shrink-0 justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={reject} className="h-9 px-3.5">Reject</Button>
          <Button size="sm" onClick={accept} className="h-9 px-3.5">Accept</Button>
        </div>
      </div>
    </div>
  )
}
