import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ds'

export function useProgressive<T>(items: T[], step = 24, resetKey?: unknown) {
  const [n, setN] = useState(step)
  const [prevKey, setPrevKey] = useState(resetKey)
  if (prevKey !== resetKey) {
    setPrevKey(resetKey)
    setN(step)
  }
  return { visible: items.slice(0, n), more: items.length > n, showMore: () => setN((v) => v + step), remaining: Math.max(0, items.length - n) }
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
