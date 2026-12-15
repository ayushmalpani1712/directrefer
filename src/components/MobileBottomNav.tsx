import { Link, useLocation } from 'react-router'
import { cn } from '@/lib/utils'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { bottomNavFor, isNavActive } from '@/data/nav'
import { shellRole } from '@/lib/shellRole'

export function MobileBottomNav() {
  const { pathname } = useLocation()
  const { role, viewingAs, requests, conversations } = useApp()
  const { user } = useAuth()

  if (!user) return null

  const navRole = shellRole(role, viewingAs, pathname)
  const counts = {
    pendingRequests: requests.filter((r) => r.status === 'requested' || r.status === 'under_review').length,
    unreadMessages: conversations.reduce((a, c) => a + c.unread, 0),
  }
  const items = bottomNavFor(navRole, counts)

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[hsl(var(--surface-border))] bg-background/90 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/75 md:hidden"
      aria-label="Main navigation"
    >
      <ul className="flex h-16 items-stretch px-1">
        {items.map((item) => {
          const active = isNavActive(item, pathname)
          const Icon = item.icon
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                to={item.href}
                aria-current={active ? 'page' : undefined}
                aria-label={item.badge ? `${item.label} (${item.badge} new)` : item.label}
                className={cn(
                  'focus-ring flex h-full flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-fast',
                  active ? 'text-foreground' : 'text-muted-foreground active:text-foreground',
                )}
              >
                <span className={cn('relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-base', active && 'bg-primary/15')}>
                  <Icon className={cn('size-[22px]', active && 'text-primary')} strokeWidth={active ? 2.25 : 1.85} aria-hidden />
                  {item.badge ? (
                    <span className="tabular absolute right-2 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-strong px-1 text-[10px] font-bold text-white ring-2 ring-background" aria-hidden>
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  ) : null}
                </span>
                <span className={cn('w-full truncate px-0.5 text-center text-[11px] leading-none', active && 'font-semibold')}>{item.short ?? item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
