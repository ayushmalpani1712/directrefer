import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Bell, ChevronLeft, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useApp } from '@/context/AppContext'
import { GAvatar } from '@/components/ui-kit'
import { MobileMenu } from '@/components/mobile/MobileMenu'
import { ROLE_ROUTE } from '@/data/constants'
import { bottomNavFor } from '@/data/nav'
import { useShellNav } from '@/hooks/useShellNav'
import { openCommandPalette } from '@/lib/commandPalette'
import { LogoMark } from '@/components/Logo'

const ROOT_PATHS = ['/', '/login', '/signup', '/auth']

const ROUTE_TITLES: Record<string, string> = {
  '/app/applications': 'Applications',
  '/app/professionals': 'Find professionals',
  '/app/companies': 'Companies',
  '/app/browse-jobs': 'Browse jobs',
  '/app/request-referral': 'Request referral',
  '/app/job-alerts': 'Job alerts',
  '/app/referrals': 'My requests',
  '/app/requests': 'Requests to me',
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

const iconButton = 'focus-ring tap-target relative flex size-10 items-center justify-center rounded-md text-foreground transition-colors duration-fast active:bg-v3-raised'

export function MobileHeader() {
  const navigate = useNavigate()
  const { unreadNotificationCount, student } = useApp()
  const { navRole, counts, pathname, candidates } = useShellNav()
  const [menuOpen, setMenuOpen] = useState(false)
  const isBranded = ROOT_PATHS.includes(pathname) || pathname.endsWith('/dashboard') || pathname === '/admin/overview'
  const tabRoot = bottomNavFor(navRole, counts, { candidates }).find((item) => item.href === pathname)

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b border-v3-line bg-background pl-2 pr-2 pt-[env(safe-area-inset-top)] md:px-3">
        <div className="flex min-w-0 items-center gap-1">
          {isBranded ? (
            <Link to={ROLE_ROUTE[navRole]} className="tap-target focus-ring flex items-center gap-2.5 rounded-md px-2 py-1" aria-label="DirectRefer home">
              <LogoMark className="h-[26px]" />
              <span className="text-lg font-semibold tracking-[-0.015em] text-foreground">DirectRefer</span>
            </Link>
          ) : (
            <>
              {!tabRoot && (
                <button type="button" onClick={() => navigate(-1)} className={iconButton} aria-label="Go back">
                  <ChevronLeft className="size-5" strokeWidth={1.75} />
                </button>
              )}
              <span className={cn('truncate text-base font-semibold tracking-[-0.01em] text-foreground', tabRoot && 'pl-2')}>
                {tabRoot ? tabRoot.label : titleFor(pathname)}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center">
          <button type="button" onClick={openCommandPalette} className={iconButton} aria-label="Search">
            <Search className="size-[18px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => navigate(`${ROLE_ROUTE[navRole]}/notifications`)}
            className={iconButton}
            aria-label={unreadNotificationCount > 0 ? `Notifications (${unreadNotificationCount} unread)` : 'Notifications'}
          >
            <Bell className="size-[18px]" strokeWidth={1.75} />
            {unreadNotificationCount > 0 && (
              <span className="tabular absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-v3-brand px-1 text-2xs font-semibold leading-none text-white ring-2 ring-background" aria-hidden>
                {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
              </span>
            )}
          </button>
          <button type="button" onClick={() => setMenuOpen(true)} className={iconButton} aria-label="Account menu" aria-haspopup="dialog">
            <GAvatar name={student?.name ?? 'U'} className="size-7 text-xs" />
          </button>
        </div>
      </header>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}
