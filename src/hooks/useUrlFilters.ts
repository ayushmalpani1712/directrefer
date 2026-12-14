import { useCallback, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { parseFilters, writeFilters, type FilterState } from '@/lib/urlFilters'

export function useUrlFilters<T extends FilterState>(defaults: T) {
  const [params, setParams] = useSearchParams()
  const defaultsRef = useRef(defaults)
  const state = useMemo(() => parseFilters(params, defaultsRef.current), [params])
  const set = useCallback(
    (patch: Partial<T>) =>
      setParams((prev) => writeFilters(prev, { ...parseFilters(prev, defaultsRef.current), ...patch }, defaultsRef.current), { replace: true }),
    [setParams],
  )
  const reset = useCallback(
    () => setParams((prev) => writeFilters(prev, defaultsRef.current, defaultsRef.current), { replace: true }),
    [setParams],
  )
  const active = useMemo(
    () => Object.keys(defaultsRef.current).filter((k) => JSON.stringify(state[k]) !== JSON.stringify(defaultsRef.current[k])).length,
    [state],
  )
  return { filters: state, setFilters: set, resetFilters: reset, activeCount: active }
}
