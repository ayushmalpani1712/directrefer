import { useLocation, useNavigate } from 'react-router'
import {
  Home, Search, Send, Briefcase, User,
  Users, LayoutDashboard, Shield, BarChart3, Inbox,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { ROLE_ROUTE, getRoleFromPath, type Role } from '@/data/constants'

type IconType = typeof Home

interface NavSlot {
  key: string
  label: string
  icon: IconType
  href: string
  badge?: number
  match?: string[]
}

function slotsFor(role: Role, pendingCount: number): NavSlot[] {
  const prefix = ROLE_ROUTE[role]

  switch (role) {
    case 'student':
      return [
        { key: 'dashboard', label: 'Dashboard', icon: Home, href: `${prefix}/dashboard` },
        { key: 'jobs', label: 'Jobs', icon: Search, href: '/job-seeker/browse-jobs' },
        { key: 'referrals', label: 'Referrals', icon: Send, href: '/job-seeker/applications', badge: pendingCount || undefined, match: ['/job-seeker/referrals', '/job-seeker/request-referral'] },
        { key: 'professionals', label: 'Pros', icon: Users, href: '/job-seeker/professionals' },
        { key: 'profile', label: 'Profile', icon: User, href: `${prefix}/profile` },
      ]
    case 'professional':
      return [
        { key: 'dashboard', label: 'Dashboard', icon: Home, href: `${prefix}/dashboard` },
        { key: 'requests', label: 'Requests', icon: Inbox, href: '/professional/referrals', badge: pendingCount || undefined },
        { key: 'talent', label: 'Talent', icon: Users, href: '/professional/talent' },
        { key: 'earnings', label: 'Earnings', icon: BarChart3, href: '/professional/analytics' },
        { key: 'profile', label: 'Profile', icon: User, href: `${prefix}/profile` },
      ]
    case 'recruiter':
      return [
        { key: 'dashboard', label: 'Dashboard', icon: Home, href: `${prefix}/dashboard` },
        { key: 'jobs', label: 'Jobs', icon: Briefcase, href: '/recruiter/jobs' },
        { key: 'candidates', label: 'Candidates', icon: Users, href: '/recruiter/talent' },
        { key: 'referrals', label: 'Pipeline', icon: Send, href: '/recruiter/screening' },
        { key: 'profile', label: 'Profile', icon: User, href: `${prefix}/profile` },
      ]
    case 'admin':
      return [
        { key: 'users', label: 'People', icon: Users, href: '/admin/users' },
        { key: 'referrals', label: 'Referrals', icon: Send, href: '/admin/referrals' },
        { key: 'admin', label: 'Admin', icon: Shield, href: '/admin/overview' },
        { key: 'screening', label: 'Trust', icon: LayoutDashboard, href: '/admin/screening' },
        { key: 'profile', label: 'Profile', icon: User, href: '/admin/profile' },
      ]
    default:
      return []
  }
}

export function MobileBottomNav() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { role, requests } = useApp()
  const { user } = useAuth()

  if (!user) return null

  const urlRole = getRoleFromPath(pathname) || role
  if (urlRole === 'admin' && !pathname.startsWith('/admin')) return null

  const pendingCount = requests.filter(
    (r) => r.status === 'requested' || r.status === 'under_review'
  ).length
  const slots = slotsFor(urlRole, pendingCount)

  const isActive = (slot: NavSlot) =>
    [slot.href, ...(slot.match || [])].some(
      (href) => pathname === href || pathname.startsWith(href + '/')
    )

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border/30 bg-background/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/80 md:hidden"
      role="navigation"
      aria-label="Main navigation"
    >
      <div className="flex h-[60px] items-center px-1">
        {slots.map((slot) => {
          const active = isActive(slot)
          const Icon = slot.icon

          return (
            <button
              key={slot.key}
              onClick={() => navigate(slot.href)}
              className={cn(
                'relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 p-0',
                active ? 'text-primary' : 'text-muted-foreground active:text-foreground'
              )}
              aria-label={slot.label}
              aria-current={active ? 'page' : undefined}
            >
              <span
                className={cn(
                  'relative flex h-8 w-12 items-center justify-center rounded-xl transition-all duration-200',
                  active && 'bg-primary/10'
                )}
              >
                <Icon
                  className={cn('h-[22px] w-[22px] transition-all duration-200', active && 'scale-105')}
                  strokeWidth={active ? 2.4 : 1.9}
                />
                {slot.badge && (
                  <span className="absolute right-1 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground ring-2 ring-background">
                    {slot.badge}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'w-full truncate px-0.5 text-center text-xs leading-none tracking-tight transition-colors',
                  active && 'font-semibold'
                )}
              >
                {slot.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
