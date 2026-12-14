import { useEffect, useState } from 'react'
import { getViewableFileUrl, isStoredFileLink } from '@/lib/fileUrl'

type State = { url?: string; loading: boolean; error?: string }

export function useViewableFileUrl(url: string | undefined | null): State {
  const [state, setState] = useState<State>(() =>
    url && !isStoredFileLink(url) ? { url, loading: false } : { loading: !!url },
  )

  useEffect(() => {
    if (!url) {
      setState({ loading: false })
      return
    }
    if (!isStoredFileLink(url)) {
      setState({ url, loading: false })
      return
    }
    let cancelled = false
    setState({ loading: true })
    getViewableFileUrl(url)
      .then((resolved) => { if (!cancelled) setState({ url: resolved, loading: false }) })
      .catch((err: unknown) => {
        if (!cancelled) setState({ loading: false, error: err instanceof Error ? err.message : 'Could not open this file' })
      })
    return () => { cancelled = true }
  }, [url])

  return state
}
