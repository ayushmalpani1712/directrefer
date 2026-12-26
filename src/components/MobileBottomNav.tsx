import { Link, useLocation } from 'react-router'
import { cn } from '@/lib/utils'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { bottomNavFor, navCounts, isNavActive } from '@/data/nav'
import { shellRole } from '@/lib/shellRole'
import { useCapabilities } from '@/hooks/useCapabilities'

export function MobileBottomNav() {
  const { pathname } = useLocation()
  const { role, viewingAs, requests, conversations } = useApp()
  const { user } = useAuth()
  const caps = useCapabilities()

  if (!user) return null

  const navRole = shellRole(role, viewingAs, pathname)
  const counts = navCounts(requests, conversations, user.id)
  const items = bottomNavFor(navRole, counts, { candidates: navRole === 'individual' && caps.canViewCandidates })

  return (
    <>
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-40 h-[calc(58px+max(0.625rem,env(safe-area-inset-bottom,0px))+1.5rem)] bg-gradient-to-t from-background from-[78%] to-transparent md:hidden" />
    <nav
      className="fixed inset-x-3 bottom-[max(0.625rem,env(safe-area-inset-bottom,0px))] z-40 rounded-[29px] border border-[hsl(var(--surface-border))] bg-card shadow-[0_8px_24px_-14px_rgba(18,21,20,0.45)] md:hidden"
      aria-label="Main navigation"
    >
      <ul className="flex h-[58px] items-stretch px-1">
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
                <span className={cn('relative flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-base', active && 'bg-primary/10')}>
                  <Icon className={cn('size-5', active && 'text-primary')} strokeWidth={active ? 2.25 : 1.85} aria-hidden />
                  {item.badge ? (
                    <span className="tabular absolute right-2 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground ring-2 ring-background" aria-hidden>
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
    </>
  )
}
