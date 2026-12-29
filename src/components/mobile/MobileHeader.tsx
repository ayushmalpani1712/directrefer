import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ChevronLeft, Bell } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/context/AppContext'
import { GAvatar } from '@/components/ui-kit'
import { MobileSheet } from '@/components/mobile/MobileSheet'
import { UserMenuHeader, UserMenuList, UserMenuShortcuts } from '@/components/UserMenuItems'
import { ROLE_ROUTE } from '@/data/constants'
import { navFor, bottomNavFor, isNavActive } from '@/data/nav'
import { useCapabilities } from '@/hooks/useCapabilities'
import { shellRole } from '@/lib/shellRole'
import { LogoMark } from '@/components/Logo'

const ROOT_PATHS = ['/', '/login', '/signup', '/auth']

const ROUTE_TITLES: Record<string, string> = {
  '/app/applications': 'Applications',
  '/app/professionals': 'Get a referral',
  '/app/companies': 'Companies',
  '/app/browse-jobs': 'Browse jobs',
  '/app/request-referral': 'Request referral',
  '/app/job-alerts': 'Job alerts',
  '/app/referrals': 'Requests',
  '/app/requests': 'Requests',
  '/app/top-referrers': 'Top referrers',
  '/app/talent': 'Give a referral',
  '/app/profile': 'Profile',
  '/app/messages': 'Messages',
  '/app/notifications': 'Notifications',
  '/app/bookmarks': 'Bookmarks',
  '/app/activity': 'Activity',
  '/app/analytics': 'Analytics',
  '/app/settings': 'Settings',
  '/app/help': 'Help',
  '/recruiter/jobs': 'Jobs',
  '/recruiter/talent': 'Talent search',
  '/recruiter/profile': 'Profile',
  '/recruiter/messages': 'Messages',
  '/recruiter/notifications': 'Notifications',
  '/recruiter/activity': 'Activity',
  '/recruiter/analytics': 'Analytics',
  '/recruiter/settings': 'Settings',
  '/recruiter/help': 'Help',
  '/admin/overview': 'Home',
  '/admin/users': 'People',
  '/admin/referrals': 'Referrals',
  '/admin/incentives': 'Rewards',
  '/admin/screening': 'Screening',
  '/admin/scoring': 'Scoring',
  '/admin/approvals': 'Approvals',
  '/admin/moderation': 'Reports',
  '/admin/analytics': 'Analytics',
  '/admin/acquisition': 'Acquisition',
  '/admin/settings': 'Site settings',
  '/admin/audit-log': 'Admin history',
  '/admin/visitors': 'Visitors',
  '/admin/time-spent': 'Time spent',
  '/admin/growth': 'Growth',
  '/admin/outreach': 'Invite people',
  '/admin/profile': 'Profile',
  '/admin/notifications': 'Notifications',
  '/messages': 'Messages',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
  '/activity': 'Activity',
  '/analytics': 'Analytics',
}

function titleFor(pathname: string): string {
  const exact = ROUTE_TITLES[pathname]
  if (exact) return exact
  if (pathname.startsWith('/recruiter/screening/analytics')) return 'Screening analytics'
  if (pathname.startsWith('/recruiter/screening')) return 'Screening'
  if (pathname.startsWith('/app/screening-results')) return 'Screening results'
  if (pathname.startsWith('/app/screening')) return 'Screening'
  if (pathname.startsWith('/app/request-referral')) return 'Request referral'
  if (pathname.startsWith('/job-seeker/screening-results')) return 'Screening results'
  if (pathname.startsWith('/job-seeker/screening')) return 'Screening'
  if (pathname.startsWith('/job-seeker/request-referral')) return 'Request referral'
  if (pathname.startsWith('/jobs/')) return 'Job details'
  if (pathname.startsWith('/professionals/') || pathname.startsWith('/job-seekers/')) return 'Profile'
  if (pathname.startsWith('/company/')) return 'Company'
  const seg = pathname.split('/').filter(Boolean).pop() || 'Home'
  const words = seg.split('-').join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function MobileHeader() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { unreadNotificationCount, role, viewingAs, student } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const isRoot = ROOT_PATHS.some((p) => pathname === p)
  const isDashboard = pathname.endsWith('/dashboard')
  const isBranded = isRoot || isDashboard
  const navRole = shellRole(role, viewingAs, pathname)
  const caps = useCapabilities()
  const navOptions = { candidates: navRole === 'individual' && caps.canViewCandidates }
  const tabRoot = bottomNavFor(navRole, { pendingRequests: 0, unreadMessages: 0 }, navOptions).find((item) => item.href === pathname)
  const moreItems = navFor(navRole, { pendingRequests: 0, unreadMessages: 0 }, navOptions).more

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between px-2 pt-[env(safe-area-inset-top)]',
          'border-b border-[hsl(var(--surface-border))] bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {isBranded ? (
            <Link to={ROLE_ROUTE[navRole]} className="focus-ring flex items-center gap-2 rounded-lg px-2 py-1" aria-label="DirectRefer home">
              <LogoMark className="h-7" />
              <span className="font-display text-base font-bold tracking-tight text-foreground">DirectRefer</span>
            </Link>
          ) : (
            <>
              {!tabRoot && (
                <button
                  onClick={() => navigate(-1)}
                  className="tap-target relative flex size-9 shrink-0 items-center justify-center rounded-lg text-foreground transition-colors active:bg-muted"
                  aria-label="Go back"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              <span className={cn('truncate text-[15px] font-semibold tracking-tight text-foreground', tabRoot && 'pl-2')}>
                {tabRoot ? tabRoot.label : titleFor(pathname)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            onClick={() => navigate(`${ROLE_ROUTE[navRole]}/notifications`)}
            className="tap-target relative flex size-9 items-center justify-center rounded-lg text-foreground transition-colors active:bg-muted"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            {unreadNotificationCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setMenuOpen(true)}
            className="tap-target relative flex size-9 items-center justify-center rounded-lg transition-transform active:scale-95"
            aria-label="Account menu"
          >
            <GAvatar name={student?.name ?? 'U'} tint={student?.gradient} className="h-8 w-8 text-[10px]" ring />
          </button>
        </div>
      </header>

      <MobileSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Account">
        <div className="px-4 pb-4">
          <UserMenuHeader onAction={() => setMenuOpen(false)} />
          <UserMenuShortcuts onAction={() => setMenuOpen(false)} />
          <div className="my-2 border-t border-border/50" />
          {moreItems.length > 0 && (
            <nav aria-label="More pages" className="grid grid-cols-2 gap-2 py-2">
              {moreItems.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isNavActive(item, pathname) ? 'page' : undefined}
                  className="surface surface-interactive focus-ring flex min-h-[52px] items-center gap-2.5 px-3 py-2 text-[13px] font-medium leading-tight"
                >
                  <item.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 break-words">{item.label}</span>
                </Link>
              ))}
            </nav>
          )}
          <div className="my-2 border-t border-border/50" />
          <UserMenuList onAction={() => setMenuOpen(false)} skip={['profile', 'settings']} />
        </div>
      </MobileSheet>
    </>
  )
}
