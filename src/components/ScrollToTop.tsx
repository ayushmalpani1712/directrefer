import { useState, useEffect } from 'react'
import { ArrowUp } from 'lucide-react'
import { IconButton } from '@/components/ds'

export function ScrollToTop() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        setVisible(window.scrollY > 600)
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  if (!visible) return null

  return (
    <IconButton
      label="Back to top"
      variant="secondary"
      size="icon"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed bottom-6 right-[max(0.5rem,calc((100vw-1320px)/2-3.25rem))] z-30 hidden h-10 w-10 rounded-full shadow-sm min-[1440px]:inline-flex"
    >
      <ArrowUp className="h-4 w-4" />
    </IconButton>
  )
}
