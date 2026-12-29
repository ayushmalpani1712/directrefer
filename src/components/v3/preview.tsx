import { useEffect, useMemo, useState } from 'react'

export function previewEnabled(): boolean {
  if (import.meta.env.DEV) return true
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('preview') === '1'
}

function readHash(states: readonly string[]): string | null {
  if (typeof window === 'undefined') return null
  const wanted = window.location.hash.replace('#', '')
  return states.includes(wanted) ? wanted : null
}

export function usePreviewState<S extends string>(states: readonly S[]): { enabled: boolean; forced: S | null } {
  const enabled = useMemo(() => previewEnabled(), [])
  const [forced, setForced] = useState<S | null>(() => (enabled ? (readHash(states) as S | null) : null))
  useEffect(() => {
    if (!enabled) return
    const onHash = () => setForced(readHash(states) as S | null)
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [enabled, states])
  return { enabled, forced }
}

export function PreviewBar<S extends string>({ enabled, forced, states }: { enabled: boolean; forced: S | null; states: readonly S[] }) {
  if (!enabled) return null
  return (
    <div className="previewbar" data-preview-bar>
      <span className="hidden sm:inline">Preview only · force a state:</span>
      <a href="#live" aria-current={forced === null ? 'true' : 'false'}>live</a>
      {states.map((s) => (
        <a key={s} href={`#${s}`} aria-current={forced === s ? 'true' : 'false'}>{s}</a>
      ))}
    </div>
  )
}
