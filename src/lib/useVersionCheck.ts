import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { toast } from 'sonner'

const CHECK_INTERVAL = 5 * 60 * 1000
const VISIBLE_CHECK_GAP = 60 * 1000
const IGNORE_KEY = 'dr_version_ignore'

export function versionSignature(html: string): string | null {
  const match = html.match(/<script[^>]+src="\/assets\/([^"]+)"/)
  return match?.[1] ?? null
}

async function fetchVersionSignature(): Promise<string | null> {
  try {
    const res = await fetch('/index.html', {
      cache: 'no-store',
      headers: { Accept: 'text/html' },
    })
    if (!res.ok) return null
    return versionSignature(await res.text())
  } catch {
    return null
  }
}

export function useVersionCheck(
  fetchSignature: () => Promise<string | null> = fetchVersionSignature,
  reload: () => void = () => window.location.reload(),
) {
  const currentRef = useRef<string | null>(null)
  const staleRef = useRef(false)
  const promptedRef = useRef(false)
  const lastCheckRef = useRef(0)
  const { pathname } = useLocation()
  const firstPathRef = useRef(pathname)

  useEffect(() => {
    if (pathname === firstPathRef.current) return
    firstPathRef.current = pathname
    if (staleRef.current) reload()
  }, [pathname, reload])

  useEffect(() => {
    let active = true

    async function check() {
      if (!active || staleRef.current) return
      lastCheckRef.current = Date.now()
      const sig = await fetchSignature()
      if (!active || !sig) return
      if (currentRef.current === null) {
        currentRef.current = sig
        return
      }
      if (currentRef.current === sig) return
      staleRef.current = true
      if (promptedRef.current) return
      let ignored: string | null = null
      try { ignored = sessionStorage.getItem(IGNORE_KEY) } catch { ignored = null }
      if (ignored === sig) return
      promptedRef.current = true
      toast.info('New version available', {
        description: 'A new version of DirectRefer is ready. Refresh to get the latest.',
        duration: 30000,
        action: {
          label: 'Refresh',
          onClick: () => {
            try { sessionStorage.removeItem(IGNORE_KEY) } catch { void 0 }
            reload()
          },
        },
        onDismiss: () => {
          try { sessionStorage.setItem(IGNORE_KEY, sig) } catch { void 0 }
        },
      })
    }

    function onVisible() {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastCheckRef.current < VISIBLE_CHECK_GAP) return
      void check()
    }

    void check()
    const timer = setInterval(check, CHECK_INTERVAL)
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [fetchSignature, reload])
}
