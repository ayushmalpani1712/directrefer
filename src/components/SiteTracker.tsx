import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { useApp } from '@/context/AppContext'
import { recordShareVisit } from '@/lib/shareLinks'
import { initTracker, markAdminBrowser, trackView } from '@/lib/tracker'

export function SiteTracker() {
  const { pathname } = useLocation()
  const { role } = useApp()

  useEffect(() => {
    initTracker()
    recordShareVisit()
  }, [])

  useEffect(() => {
    if (role === 'admin') markAdminBrowser()
  }, [role])

  useEffect(() => {
    trackView(pathname)
  }, [pathname])

  return null
}
