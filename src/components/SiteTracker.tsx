import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { initTracker, trackView } from '@/lib/tracker'

export function SiteTracker() {
  const { pathname } = useLocation()

  useEffect(() => {
    initTracker()
  }, [])

  useEffect(() => {
    trackView(pathname)
  }, [pathname])

  return null
}
