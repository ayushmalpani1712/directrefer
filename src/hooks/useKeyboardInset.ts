import { useEffect, useState } from 'react'

const OPEN_THRESHOLD = 120

export function useKeyboardInset(): { inset: number; open: boolean } {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const zoomed = (vv.scale ?? 1) > 1.01
      const next = zoomed ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
      setInset(next)
      const root = document.documentElement.style
      root.setProperty('--keyboard-inset', `${next}px`)
      if (next >= OPEN_THRESHOLD) root.setProperty('--dock-space', `${next}px`)
      else root.removeProperty('--dock-space')
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      document.documentElement.style.removeProperty('--keyboard-inset')
      document.documentElement.style.removeProperty('--dock-space')
    }
  }, [])

  return { inset, open: inset >= OPEN_THRESHOLD }
}
