import { useEffect, useRef, useState, type ReactNode } from 'react'

export function DeferUntilVisible({ children, fallback, rootMargin = '400px' }: { children: ReactNode; fallback: ReactNode; rootMargin?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (show || !ref.current) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setShow(true)
        io.disconnect()
      }
    }, { rootMargin })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [show, rootMargin])

  return <div ref={ref}>{show ? children : fallback}</div>
}
