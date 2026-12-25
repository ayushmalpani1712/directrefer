import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

const STORE_KEY = 'dr_scroll_positions'
const MAX_WAIT_MS = 2500
const MAX_ENTRIES = 60

function loadPositions(): Map<string, number> {
  try {
    const raw = sessionStorage.getItem(STORE_KEY)
    const parsed = raw ? (JSON.parse(raw) as [string, number][]) : []
    return new Map(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Map()
  }
}

const positions = loadPositions()

function savePositions() {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify([...positions].slice(-MAX_ENTRIES)))
  } catch {
    return
  }
}

function jump(top: number) {
  window.scrollTo({ top, left: 0, behavior: 'instant' })
}

export function restoreScroll(target: number, maxWaitMs = MAX_WAIT_MS): () => void {
  let frame = 0
  let stopped = false
  const started = performance.now()
  const stop = () => {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    window.removeEventListener('wheel', stop)
    window.removeEventListener('touchstart', stop)
    window.removeEventListener('keydown', stop)
  }
  const step = () => {
    if (stopped) return
    const reachable = document.documentElement.scrollHeight - window.innerHeight
    if (reachable >= target) {
      jump(target)
      stop()
      return
    }
    jump(Math.max(0, reachable))
    if (performance.now() - started > maxWaitMs) {
      stop()
      return
    }
    frame = requestAnimationFrame(step)
  }
  window.addEventListener('wheel', stop, { passive: true })
  window.addEventListener('touchstart', stop, { passive: true })
  window.addEventListener('keydown', stop)
  step()
  return stop
}

export function ScrollManager() {
  const location = useLocation()
  const type = useNavigationType()
  const previous = useRef<{ key: string; pathname: string } | null>(null)

  useEffect(() => {
    try {
      window.history.scrollRestoration = 'manual'
    } catch {
      return
    }
    window.addEventListener('pagehide', savePositions)
    return () => window.removeEventListener('pagehide', savePositions)
  }, [])

  useLayoutEffect(() => {
    const key = location.key
    const onScroll = () => positions.set(key, window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [location.key])

  useLayoutEffect(() => {
    const last = previous.current
    previous.current = { key: location.key, pathname: location.pathname }
    if (type === 'POP' || !last) {
      const saved = positions.get(location.key)
      if (saved === undefined) {
        if (last) jump(0)
        return
      }
      return restoreScroll(saved)
    }
    if (last.pathname === location.pathname || location.hash) return
    jump(0)
  }, [location.key, location.pathname, location.hash, type])

  return null
}
