import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { MotionConfig } from 'framer-motion'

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
import { WelcomePanel } from '@/components/WelcomePanel'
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
          className="tap-target relative flex size-9 items-center justify-center rounded-lg transition-transform hover:bg-muted active:scale-95"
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
            'relative flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-fast',
            active
              ? 'bg-foreground/[0.06] text-foreground before:absolute before:left-0 before:top-2 before:h-[calc(100%-1rem)] before:w-[3px] before:rounded-r-full before:bg-primary'
              : 'text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground',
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
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="h-16 justify-center border-b border-sidebar-border px-4">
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
      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu>
          <SidebarLink item={{ label: 'Settings', href: `${prefix}/settings`, icon: Settings, match: ['/settings'] }} active={pathname === `${prefix}/settings` || pathname === '/settings'} />
          {role === 'admin' && viewingAs === 'admin' && navRole !== 'admin' && (
            <SidebarLink item={{ label: 'Admin', href: '/admin/overview', icon: Shield }} active={false} />
          )}
          <SidebarLink item={{ label: 'Help', href: `${prefix}/help`, icon: CircleHelp }} active={pathname === `${prefix}/help` || pathname === '/help'} />
        </SidebarMenu>
        {state !== 'collapsed' && (
          <div className="mt-2 flex items-center gap-2.5 rounded-lg px-2 py-2">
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
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-[hsl(var(--surface-border))] bg-background/80 px-4 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 lg:px-8">
      <SidebarTrigger className="focus-ring -ml-1 size-10 text-muted-foreground hover:text-foreground" aria-label="Toggle sidebar" />
      <button
        type="button"
        onClick={openCommandPalette}
        className="focus-ring group flex h-10 min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-field border border-[hsl(var(--surface-border))] bg-[hsl(var(--surface))] px-3.5 text-left text-sm text-muted-foreground transition-colors duration-fast hover:border-foreground/15 hover:text-foreground"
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
    <div key={fade ? pathname : undefined} className={cn('flex flex-col min-w-0 min-h-0', fade && 'motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200')}>
      <ErrorBoundary key={pathname}>
        <Outlet />
      </ErrorBoundary>
    </div>
  )
}

function useStandaloneFade(): boolean {
  const [standalone] = useState(() => isStandalone())
  return standalone
}

// ── Shell ───────────────────────────────────────────────────
export default function AppShell() {
  return (
    <MotionConfig reducedMotion="user">
      <AppShellInner />
    </MotionConfig>
  )
}

function AppShellInner() {
  const isMobile = useMobile()
  const keyboard = useKeyboardInset()

  if (isMobile) {
    return (
      <div className="flex flex-col min-h-dvh bg-background">
        <SkipToContent />
        <MobileHeader />
        <main id="main-content" className={cn('mx-auto w-full min-w-0 flex-1 overflow-x-clip pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] pt-4', keyboard.open ? 'pb-[calc(var(--keyboard-inset,0px)+1rem)]' : 'pb-[calc(88px+env(safe-area-inset-bottom,0px))]')}>
          <IsThisYouCard />
          <WelcomePanel />
          <AnimatedOutlet />
        </main>
        {!keyboard.open && <MobileBottomNav />}
      </div>
    )
  }

  return (
    <SidebarProvider>
      <SkipToContent />
      <AppSidebar aria-label="Main navigation" />
      <SidebarInset className="bg-background flex flex-col min-w-0 min-h-0 overflow-y-auto overflow-x-hidden">
        <AnnouncementBanner />
        <Topbar />
        <main id="main-content" className="mx-auto w-full min-w-0 max-w-[1240px] min-h-0 overflow-x-clip px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <IsThisYouCard />
          <WelcomePanel />
          <AnimatedOutlet />
        </main>
      </SidebarInset>
      <MobileBottomNav />
      <LazyCommandPalette />
    </SidebarProvider>
  )
}
