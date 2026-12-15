import { useState, useEffect, useCallback, useRef } from 'react'
import { AlertTriangle, LogOut } from 'lucide-react'
import { Button } from '@/components/ds'
import { useAuth } from '@/context/AuthContext'

const INACTIVITY_WARNING_MS = 30 * 60 * 1000
const INACTIVITY_LOGOUT_MS = 35 * 60 * 1000
const ACTIVITY_STORAGE_KEY = 'dr_last_activity'
const WRITE_THROTTLE_MS = 15 * 1000

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const

function readLastActivity(fallback: number): number {
  try {
    const value = Number(localStorage.getItem(ACTIVITY_STORAGE_KEY))
    return value > 0 ? Math.max(value, fallback) : fallback
  } catch {
    return fallback
  }
}

function writeLastActivity(now: number) {
  try {
    localStorage.setItem(ACTIVITY_STORAGE_KEY, String(now))
  } catch {
    return
  }
}

function formatRemaining(ms: number): string {
  const totalSec = Math.ceil(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return min > 0 ? `${min}:${String(sec).padStart(2, '0')}` : `${sec}s`
}

export function SessionTimeout() {
  const { user, signOut } = useAuth()
  const [warning, setWarning] = useState(false)
  const [remaining, setRemaining] = useState(0)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const tickRef = useRef<ReturnType<typeof setInterval>>(undefined)
  const localActivityRef = useRef(Date.now())
  const lastWriteRef = useRef(0)
  const doneRef = useRef(false)
  const warningRef = useRef(false)

  const clearAll = () => {
    clearTimeout(timerRef.current)
    clearInterval(tickRef.current)
  }

  const setWarn = (v: boolean) => {
    warningRef.current = v
    setWarning(v)
  }

  const finish = useCallback(async () => {
    if (doneRef.current) return
    doneRef.current = true
    clearAll()
    setWarn(false)
    await signOut({ scope: 'local', resumePush: true })
  }, [signOut])

  const check = useCallback(() => {
    if (doneRef.current) return
    clearAll()
    const now = Date.now()
    const last = readLastActivity(localActivityRef.current)
    const idle = now - last
    if (idle >= INACTIVITY_LOGOUT_MS) {
      void finish()
      return
    }
    if (idle >= INACTIVITY_WARNING_MS) {
      setWarn(true)
      setRemaining(last + INACTIVITY_LOGOUT_MS - now)
      tickRef.current = setInterval(() => {
        setRemaining(Math.max(0, readLastActivity(localActivityRef.current) + INACTIVITY_LOGOUT_MS - Date.now()))
      }, 1000)
      timerRef.current = setTimeout(check, last + INACTIVITY_LOGOUT_MS - now + 50)
      return
    }
    setWarn(false)
    timerRef.current = setTimeout(check, last + INACTIVITY_WARNING_MS - now + 50)
  }, [finish])

  const markActive = useCallback((force = false) => {
    const now = Date.now()
    localActivityRef.current = now
    if (force || now - lastWriteRef.current >= WRITE_THROTTLE_MS) {
      lastWriteRef.current = now
      writeLastActivity(now)
    }
  }, [])

  useEffect(() => {
    if (!user) {
      clearAll()
      setWarn(false)
      return
    }
    doneRef.current = false
    markActive(true)
    check()

    const onActivity = () => {
      if (warningRef.current) return
      markActive()
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVITY_STORAGE_KEY) check()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }

    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, onActivity, { passive: true }))
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearAll()
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, onActivity))
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user?.id, check, markActive])

  const stay = () => {
    markActive(true)
    check()
  }

  if (!warning) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm motion-safe:animate-in motion-safe:fade-in">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="session-timeout-title"
        aria-describedby="session-timeout-desc"
        className="surface-raised w-full max-w-md p-6 motion-safe:animate-in motion-safe:zoom-in-95"
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-warning/10">
            <AlertTriangle className="size-5 text-warning" aria-hidden />
          </div>
          <h2 id="session-timeout-title" className="text-lg font-semibold">Still there?</h2>
        </div>
        <p id="session-timeout-desc" className="mb-6 text-sm text-muted-foreground">
          For your security we'll sign you out of this device in{' '}
          <span className="tabular font-semibold text-foreground" aria-live="polite">{formatRemaining(remaining)}</span>.
        </p>
        <div className="flex gap-3">
          <Button className="flex-1" onClick={stay} autoFocus>Stay signed in</Button>
          <Button variant="secondary" className="flex-1" onClick={() => void finish()}>
            <LogOut className="size-4" aria-hidden /> Sign out
          </Button>
        </div>
      </div>
    </div>
  )
}
