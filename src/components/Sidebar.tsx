import { useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown, ChevronsUpDown, Search, Shield } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { GAvatar } from '@/components/ui-kit'
import { Logo } from '@/components/Logo'
import { UserMenuHeader, UserMenuList } from '@/components/UserMenuItems'
import { useApp } from '@/context/AppContext'
import { isNavActive, sideNavFor, type NavItem } from '@/data/nav'
import { readMoreOpen, saveMoreOpen } from '@/lib/sideMore'
import { useShellNav } from '@/hooks/useShellNav'
import { openCommandPalette } from '@/lib/commandPalette'
import { cn } from '@/lib/utils'

function SideLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isNavActive(item, pathname)
  return (
    <li>
      <Link
        to={item.href}
        viewTransition
        aria-current={active ? 'page' : undefined}
        aria-label={item.badge ? `${item.label} (${item.badge} new)` : undefined}
        className={cn(
          'focus-ring group flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-[14.5px] font-medium transition-colors duration-fast',
          active ? 'bg-v3-canvas text-foreground shadow-[0_0_0_1px_var(--v3-line),var(--shadow-xs)]' : 'text-v3-ink-2 hover:bg-v3-raised hover:text-foreground',
        )}
      >
        <item.icon className={cn('size-[18px] shrink-0', active ? 'text-v3-brand' : 'text-v3-mute')} strokeWidth={1.75} aria-hidden />
        <span className="truncate">{item.label}</span>
        {item.badge ? <span className="tabular ml-auto text-[13px] font-semibold text-v3-mute" aria-hidden>{item.badge > 99 ? '99+' : item.badge}</span> : null}
      </Link>
    </li>
  )
}

export function Sidebar() {
  const { student, role, viewingAs } = useApp()
  const { navRole, counts, pathname, candidates } = useShellNav()
  const nav = sideNavFor(navRole, counts, { candidates })
  const [moreOpen, setMoreOpen] = useState(readMoreOpen)
  const toggleMore = () => setMoreOpen((open) => { saveMoreOpen(!open); return !open })
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  const backToAdmin: NavItem[] = role === 'admin' && viewingAs === 'admin' && navRole !== 'admin' ? [{ label: 'Admin', href: '/admin/overview', icon: Shield }] : []
  const list = (items: NavItem[]) => <ul className="space-y-0.5">{items.map((item) => <SideLink key={item.href} item={item} pathname={pathname} />)}</ul>

  return (
    <aside className="sticky top-0 flex h-dvh flex-col overflow-y-auto px-3 py-4 [scrollbar-width:thin]">
      <div className="flex min-h-11 items-center justify-between gap-2 px-2.5">
        <Logo />
        {navRole === 'admin' && <span className="rounded-full bg-v3-ink px-2.5 py-0.5 text-xs font-semibold text-white">Admin</span>}
      </div>
      <button
        type="button"
        onClick={openCommandPalette}
        aria-label="Search or jump to a page"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        className="focus-ring mb-5 mt-3 flex min-h-[38px] w-full items-center gap-2.5 rounded-md border border-v3-line bg-v3-canvas px-2.5 text-sm text-v3-mute shadow-xs transition-colors duration-fast hover:border-v3-edge hover:text-foreground"
      >
        <Search className="size-[18px]" strokeWidth={1.75} aria-hidden />
        Search
      </button>
      <nav aria-label="Main navigation" className="space-y-5">
        {nav.top.length > 0 && list(nav.top)}
        {nav.groups.map((g) => (
          <div key={g.label}>
            <h2 className="px-2.5 pb-1.5 text-[13px] font-medium tracking-normal text-v3-mute">{g.label}</h2>
            {list(g.items)}
            {g.more && g.more.length > 0 && (() => {
              const inside = g.more.some((item) => isNavActive(item, pathname))
              const open = moreOpen || inside
              return (
                <>
                  <button type="button" onClick={toggleMore} aria-expanded={open} disabled={inside} className="focus-ring mt-0.5 flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-[14.5px] font-medium text-v3-mute transition-colors duration-fast hover:bg-v3-raised hover:text-foreground disabled:hover:bg-transparent">
                    <ChevronDown className={cn('size-[18px] shrink-0 transition-transform duration-fast', open && 'rotate-180')} strokeWidth={1.75} aria-hidden />
                    {open ? 'Less' : 'More'}
                  </button>
                  {open && <div className="mt-0.5">{list(g.more)}</div>}
                </>
              )
            })()}
          </div>
        ))}
      </nav>
      <div className="mt-auto pt-5">
        {list([...backToAdmin, ...nav.foot])}
        <div className="mt-2 border-t border-v3-line pt-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Account menu" className="focus-ring flex min-h-11 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm font-medium transition-colors duration-fast hover:bg-v3-raised">
                <GAvatar name={student?.name ?? 'U'} className="size-7 bg-v3-line text-xs" />
                <span className="min-w-0 flex-1 truncate">{student?.name || 'Your account'}</span>
                <ChevronsUpDown className="size-4 shrink-0 text-v3-mute" strokeWidth={1.75} aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-72 rounded-xl p-2">
              <UserMenuHeader />
              <DropdownMenuSeparator />
              <UserMenuList />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </aside>
  )
}
