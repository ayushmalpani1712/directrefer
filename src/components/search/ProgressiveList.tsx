import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ds'

const shownByEntry = new Map<string, number>()

function entryId(resetKey: unknown): string {
  if (typeof window === 'undefined') return `server|${String(resetKey)}`
  const state = window.history.state as { key?: string } | null
  return `${state?.key ?? 'default'}|${window.location.pathname}|${String(resetKey)}`
}

export function useProgressive<T>(items: T[], step = 24, resetKey?: unknown) {
  const [n, setN] = useState(() => shownByEntry.get(entryId(resetKey)) ?? step)
  const [prevKey, setPrevKey] = useState(resetKey)
  if (prevKey !== resetKey) {
    setPrevKey(resetKey)
    setN(shownByEntry.get(entryId(resetKey)) ?? step)
  }
  const showMore = () => setN((v) => {
    const next = v + step
    shownByEntry.set(entryId(resetKey), next)
    return next
  })
  return { visible: items.slice(0, n), more: items.length > n, showMore, remaining: Math.max(0, items.length - n) }
}

export function LoadMore({ more, onMore, remaining }: { more: boolean; onMore: () => void; remaining: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !more || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) onMore() }, { rootMargin: '400px' })
    io.observe(el)
    return () => io.disconnect()
  }, [more, onMore])
  if (!more) return null
  return (
    <div ref={ref} className="flex justify-center pt-2">
      <Button variant="secondary" onClick={onMore}>Show more ({remaining})</Button>
    </div>
  )
}
