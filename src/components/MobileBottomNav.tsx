import { useState } from 'react'
import { Link } from 'react-router'
import { Menu } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/AuthContext'
import { bottomNavFor, isNavActive, moreNavFor } from '@/data/nav'
import { useShellNav } from '@/hooks/useShellNav'
import { MobileMenu } from '@/components/mobile/MobileMenu'

const tab = 'focus-ring relative flex h-full w-full flex-col items-center justify-center gap-1 rounded-md text-xs font-medium transition-colors duration-fast'

export function MobileBottomNav() {
  const { user } = useAuth()
  const { navRole, counts, pathname, candidates } = useShellNav()
  const [menuOpen, setMenuOpen] = useState(false)

  if (!user) return null

  const items = bottomNavFor(navRole, counts, { candidates })
  const more = moreNavFor(navRole, counts, { candidates }).flatMap((g) => g.items)
  const waiting = more.reduce((n, i) => n + (i.badge ?? 0), 0)
  const inMore = !items.some((i) => isNavActive(i, pathname)) && more.some((i) => isNavActive(i, pathname))

  return (
    <>
      <nav data-bottom-nav className="fixed inset-x-0 bottom-0 z-40 border-t border-v3-line bg-v3-canvas pb-[env(safe-area-inset-bottom,0px)] lg:hidden" aria-label="Main navigation">
        <ul className="mx-auto flex h-[62px] max-w-xl items-stretch px-1">
          {items.map((item) => {
            const active = isNavActive(item, pathname)
            return (
              <li key={item.href} className="min-w-0 flex-1">
                <Link
                  to={item.href}
                  viewTransition
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.badge ? `${item.label} (${item.badge} new)` : undefined}
                  className={cn(tab, active ? 'text-foreground' : 'text-v3-mute')}
                >
                  <item.icon className={cn('size-5', active && 'text-v3-brand')} strokeWidth={1.75} aria-hidden />
                  {item.badge ? <Badge value={item.badge} /> : null}
                  {item.short ?? item.label}
                </Link>
              </li>
            )
          })}
          <li className="min-w-0 flex-1">
            <button type="button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-expanded={menuOpen} aria-label={waiting ? `More (${waiting} new)` : undefined} className={cn(tab, inMore ? 'text-foreground' : 'text-v3-mute')}>
              <Menu className={cn('size-5', inMore && 'text-v3-brand')} strokeWidth={1.75} aria-hidden />
              {waiting ? <Badge value={waiting} /> : null}
              More
            </button>
          </li>
        </ul>
      </nav>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}

function Badge({ value }: { value: number }) {
  return (
    <span className="tabular absolute left-1/2 top-1.5 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-v3-brand px-1 text-2xs font-semibold leading-none text-white ring-2 ring-background" aria-hidden>
      {value > 9 ? '9+' : value}
    </span>
  )
}
