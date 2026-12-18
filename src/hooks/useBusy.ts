import { useCallback, useRef, useState } from 'react'

export function useBusy() {
  const running = useRef(false)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const run = useCallback(async <T,>(action: () => Promise<T> | T, key?: string): Promise<T | undefined> => {
    if (running.current) return undefined
    running.current = true
    setBusy(true)
    setBusyKey(key ?? null)
    try {
      return await action()
    } finally {
      running.current = false
      setBusy(false)
      setBusyKey(null)
    }
  }, [])

  return { busy, busyKey, run }
}
