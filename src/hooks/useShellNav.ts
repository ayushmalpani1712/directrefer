import { useLocation } from 'react-router'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { navCounts } from '@/data/nav'
import { useCapabilities } from '@/hooks/useCapabilities'
import { shellRole } from '@/lib/shellRole'

export function useShellNav() {
  const { role, viewingAs, requests, conversations, unreadNotificationCount } = useApp()
  const { pathname } = useLocation()
  const { user } = useAuth()
  const caps = useCapabilities()
  const navRole = shellRole(role, viewingAs, pathname)
  const counts = { ...navCounts(requests, conversations, user?.id), unreadNotifications: unreadNotificationCount }
  return { navRole, counts, pathname, candidates: navRole === 'individual' && caps.canViewCandidates }
}
