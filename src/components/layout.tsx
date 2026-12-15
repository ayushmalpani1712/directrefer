import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'

import {
  Bell, ChevronDown, CircleHelp, MessageSquare, MoreHorizontal, Search,
  Settings, Shield, type LucideIcon,
} from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem,
  SidebarProvider, SidebarRail, SidebarTrigger, useSidebar,
} from '@/components/ui/sidebar'
import { GAvatar } from '@/components/ui-kit'
import { AnnouncementBanner } from '@/components/AnnouncementBanner'
import { IsThisYouCard } from '@/components/IsThisYouCard'
import { useApp } from '@/context/AppContext'
import { ROLE_META, ROLE_ROUTE, getMessagesPath } from '@/data/constants'
import { navFor, isNavActive, type NavItem } from '@/data/nav'
import { shellRole } from '@/lib/shellRole'
import { Logo, LogoMark } from '@/components/Logo'
import { cn } from '@/lib/utils'
import { MobileBottomNav } from '@/components/MobileBottomNav'
import { useMobile } from '@/hooks/use-mobile'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import { isStandalone } from '@/lib/install'
import { MobileHeader } from '@/components/mobile/MobileHeader'
import { SkipToContent } from '@/components/SkipToContent'
import { UserMenuHeader, UserMenuList } from '@/components/UserMenuItems'

export { Logo }

// ── Workspace switcher (inlined) ────────────────────────────
function WorkspaceSwitcher() {
  const { student } = useApp()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex h-11 w-11 items-center justify-center rounded-lg transition-transform hover:bg-muted active:scale-95"
          aria-label="Account menu"
        >
          <GAvatar name={student?.name ?? 'U'} color={student?.gradient} className="h-8 w-8 text-[10px]" ring />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-72 p-2">
        <UserMenuHeader />
        <DropdownMenuSeparator />
        <UserMenuList />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ── Command palette (inlined lazy) ─────────────────────────
const LazyCommandPaletteInner = lazy(() => import('./CommandPaletteInner'))

function LazyCommandPalette() {
  return (
    <Suspense fallback={null}>
      <LazyCommandPaletteInner />
    </Suspense>
  )
}

// ── Sidebar ─────────────────────────────────────────────────
function useShellNav() {
  const { role, viewingAs, requests, conversations } = useApp()
  const { pathname } = useLocation()
  const navRole = shellRole(role, viewingAs, pathname)
  const counts = {
    pendingRequests: requests.filter((r) => r.status === 'requested' || r.status === 'under_review').length,
    unreadMessages: conversations.reduce((a, c) => a + c.unread, 0),
  }
  return { navRole, counts, pathname, role, viewingAs }
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild tooltip={item.label} isActive={active}>
        <Link
          to={item.href}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'relative flex min-h-[40px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-fast',
            active
              ? 'bg-gradient-to-r from-primary/[0.22] to-primary/[0.04] text-foreground shadow-[inset_0_1px_0_0_hsl(0_0%_100%/0.08),0_0_0_1px_hsl(var(--primary)/0.22),0_8px_24px_-12px_hsl(var(--primary)/0.6)]'
              : 'text-muted-foreground hover:bg-white/[0.045] hover:text-foreground',
          )}
        >
          <item.icon className={cn('size-[18px] shrink-0', active && 'text-primary')} aria-hidden />
          <span className="truncate">{item.label}</span>
        </Link>
      </SidebarMenuButton>
      {item.badge ? (
        <SidebarMenuBadge className="tabular rounded-full bg-primary/15 px-1.5 text-2xs font-semibold text-primary" aria-label={`${item.badge} new`}>
          {item.badge > 99 ? '99+' : item.badge}
        </SidebarMenuBadge>
      ) : null}
    </SidebarMenuItem>
  )
}

function AppSidebar() {
  const { student } = useApp()
  const { state, setOpenMobile } = useSidebar()
  const { navRole, counts, pathname, role, viewingAs } = useShellNav()
  const [moreOpen, setMoreOpen] = useState(false)
  const prefix = ROLE_ROUTE[navRole]
  const { primary, more, groups } = navFor(navRole, counts)
  const moreActive = more.some((i) => isNavActive(i, pathname))

  useEffect(() => { setOpenMobile(false) }, [setOpenMobile])

  return (
    <Sidebar collapsible="icon" variant="floating" className="border-none">
      <SidebarHeader className="h-16 justify-center border-b border-white/[0.06] px-4">
        {state === 'collapsed' ? (
          <Link to="/" className="focus-ring flex size-8 items-center justify-center rounded-lg" aria-label="Direct Refer — Go to homepage">
            <LogoMark className="h-6" />
          </Link>
        ) : (
          <Logo />
        )}
      </SidebarHeader>
      <SidebarContent className="px-2 py-2">
        {groups ? (
          groups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel className="text-2xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => <SidebarLink key={item.href} item={item} active={isNavActive(item, pathname)} />)}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))
        ) : (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {primary.map((item) => <SidebarLink key={item.href} item={item} active={isNavActive(item, pathname)} />)}
              </SidebarMenu>
            </SidebarGroupContent>
            {more.length > 0 && (
              <SidebarGroupContent className="mt-4">
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setMoreOpen((v) => !v)}
                      aria-expanded={moreOpen || moreActive}
                      tooltip="More"
                      className="flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors duration-fast hover:bg-foreground/[0.04] hover:text-foreground"
                    >
                      <MoreHorizontal className="size-[18px] shrink-0" aria-hidden />
                      <span className="truncate">More</span>
                      <ChevronDown className={cn('ml-auto size-4 transition-transform duration-base', (moreOpen || moreActive) && 'rotate-180')} aria-hidden />
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  {(moreOpen || moreActive) && more.map((item) => <SidebarLink key={item.href} item={item} active={isNavActive(item, pathname)} />)}
                </SidebarMenu>
              </SidebarGroupContent>
            )}
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter className="border-t border-white/[0.06] p-2">
        <SidebarMenu>
          <SidebarLink item={{ label: 'Settings', href: `${prefix}/settings`, icon: Settings, match: ['/settings'] }} active={pathname === `${prefix}/settings` || pathname === '/settings'} />
          {role === 'admin' && viewingAs === 'admin' && navRole !== 'admin' && (
            <SidebarLink item={{ label: 'Admin', href: '/admin/overview', icon: Shield }} active={false} />
          )}
          <SidebarLink item={{ label: 'Help', href: `${prefix}/help`, icon: CircleHelp }} active={pathname === `${prefix}/help` || pathname === '/help'} />
        </SidebarMenu>
        {state !== 'collapsed' && (
          <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-white/[0.035] px-2 py-2 ring-1 ring-white/[0.06]">
            <GAvatar name={student.name} color={student.gradient} className="size-8 text-xs" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-body-sm font-medium">{student.name}</div>
              <div className="truncate text-2xs text-muted-foreground">{ROLE_META[navRole].label}</div>
            </div>
          </div>
        )}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

// ── Topbar ──────────────────────────────────────────────────
function openCommandPalette() {
  document.dispatchEvent(new CustomEvent('toggle-command-palette'))
}

function Topbar() {
  const { notifications } = useApp()
  const { navRole, counts } = useShellNav()
  const prefix = ROLE_ROUTE[navRole]
  const unreadNotifs = notifications.filter((n) => !n.read).length
  const navigate = useNavigate()
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-white/[0.04] bg-black/40 px-4 backdrop-blur-xl lg:px-8">
      <SidebarTrigger className="focus-ring -ml-1 size-10 text-muted-foreground hover:text-foreground" aria-label="Toggle sidebar" />
      <button
        type="button"
        onClick={openCommandPalette}
        className="focus-ring group flex h-10 min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-full border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-white/[0.02] px-4 text-left text-sm text-muted-foreground shadow-[inset_0_1px_0_0_hsl(0_0%_100%/0.06)] transition-colors duration-fast hover:border-white/15 hover:text-foreground"
        aria-label="Search or jump to a page"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate">Search or jump to…</span>
        <kbd className="hidden rounded border border-[hsl(var(--surface-border))] px-1.5 py-0.5 font-mono text-2xs text-muted-foreground sm:inline">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <IconLink onClick={() => navigate(getMessagesPath(navRole))} label="Messages" count={counts.unreadMessages} icon={MessageSquare} />
        <IconLink onClick={() => navigate(`${prefix}/notifications`)} label="Notifications" count={unreadNotifs} icon={Bell} tone="alert" />
        <WorkspaceSwitcher />
      </div>
    </header>
  )
}

function IconLink({ onClick, label, count, icon: Icon, tone = 'primary' }: { onClick: () => void; label: string; count: number; icon: LucideIcon; tone?: 'primary' | 'alert' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring relative flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-fast hover:bg-foreground/[0.05] hover:text-foreground"
      aria-label={count > 0 ? `${label} (${count} unread)` : label}
    >
      <Icon className="size-[18px]" aria-hidden />
      {count > 0 && (
        <span className={cn('tabular absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ring-2 ring-background', tone === 'alert' ? 'bg-rose-500' : 'bg-primary-strong')} aria-hidden>
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  )
}

// ── Animated Outlet ─────────────────────────────────────────
function AnimatedOutlet() {
  const { pathname } = useLocation()
  const fade = useStandaloneFade()
  return (
    <div key={pathname} className={cn('page-stagger flex flex-col min-w-0 min-h-0', fade && 'motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200')}>
      <Outlet />
    </div>
  )
}

function useStandaloneFade(): boolean {
  const [standalone] = useState(() => isStandalone())
  return standalone
}

// ── Shell ───────────────────────────────────────────────────
function useSpotlight() {
  useEffect(() => {
    if (!window.matchMedia?.('(hover: hover)').matches) return
    let frame = 0
    const onMove = (e: PointerEvent) => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const el = (e.target as Element | null)?.closest?.('.surface, [data-slot="card"]') as HTMLElement | null
        if (!el) return
        const r = el.getBoundingClientRect()
        el.style.setProperty('--mx', `${e.clientX - r.left}px`)
        el.style.setProperty('--my', `${e.clientY - r.top}px`)
      })
    }
    document.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      document.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [])
}

export default function AppShell() {
  const isMobile = useMobile()
  const keyboard = useKeyboardInset()
  useSpotlight()

  if (isMobile) {
    return (
      <div className="app-shell relative flex flex-col min-h-dvh bg-black">
        <div className="app-canvas" aria-hidden />
        <SkipToContent />
        <MobileHeader />
        <main id="main-content" className={cn('relative z-[1] mx-auto w-full min-w-0 flex-1 overflow-x-clip pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] pt-4', keyboard.open ? 'pb-[calc(var(--keyboard-inset,0px)+1rem)]' : 'pb-[calc(88px+env(safe-area-inset-bottom,0px))]')}>
          <IsThisYouCard />
          <AnimatedOutlet />
        </main>
        {!keyboard.open && <MobileBottomNav />}
      </div>
    )
  }

  return (
    <SidebarProvider className="app-shell bg-black">
      <div className="app-canvas" aria-hidden />
      <SkipToContent />
      <AppSidebar aria-label="Main navigation" />
      <SidebarInset className="relative z-[1] flex min-h-0 min-w-0 flex-col overflow-y-auto overflow-x-hidden bg-transparent">
        <AnnouncementBanner />
        <Topbar />
        <main id="main-content" className="mx-auto w-full min-w-0 max-w-[1240px] min-h-0 overflow-x-clip px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <IsThisYouCard />
          <AnimatedOutlet />
        </main>
      </SidebarInset>
      <MobileBottomNav />
      <LazyCommandPalette />
    </SidebarProvider>
  )
}
