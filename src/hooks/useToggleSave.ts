import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveState = 'idle' | 'saving' | 'saved' | 'failed'

export function useToggleSave(save: (value: boolean) => Promise<boolean>, apply: (value: boolean) => void) {
  const [state, setState] = useState<SaveState>('idle')
  const timer = useRef<number | undefined>(undefined)
  const latest = useRef({ save, apply })
  latest.current = { save, apply }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const run = useCallback(async (value: boolean) => {
    window.clearTimeout(timer.current)
    latest.current.apply(value)
    setState('saving')
    let ok = false
    try {
      ok = await latest.current.save(value)
    } catch {
      ok = false
    }
    if (!ok) latest.current.apply(!value)
    setState(ok ? 'saved' : 'failed')
    timer.current = window.setTimeout(() => setState('idle'), ok ? 2500 : 5000)
  }, [])

  return { state, run }
}
