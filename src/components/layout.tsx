import { lazy, Suspense, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { BrandLoader } from '@/components/ds/BrandLoader'
import { MotionConfig } from 'framer-motion'

import {
  Bell, ChevronDown, CircleHelp, MessageSquare, Search,
  Settings, Shield, type LucideIcon,
} from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { SidebarProvider } from '@/components/ui/sidebar'
import { GAvatar } from '@/components/ui-kit'
import { AnnouncementBanner } from '@/components/AnnouncementBanner'
import { IsThisYouCard } from '@/components/IsThisYouCard'
import { WelcomePanel } from '@/components/WelcomePanel'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { ROLE_ROUTE, getMessagesPath } from '@/data/constants'
import { navFor, navCounts, isNavActive, type NavItem } from '@/data/nav'
import { useCapabilities } from '@/hooks/useCapabilities'
import { shellRole } from '@/lib/shellRole'
import { Logo } from '@/components/Logo'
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
          className="tap-target relative flex size-9 items-center justify-center rounded-full transition-transform hover:bg-muted active:scale-95"
          aria-label="Account menu"
        >
          <GAvatar name={student?.name ?? 'U'} tint={student?.gradient} className="h-8 w-8 text-[10px]" ring />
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
  const { user } = useAuth()
  const counts = navCounts(requests, conversations, user?.id)
  const caps = useCapabilities()
  const candidates = navRole === 'individual' && caps.canViewCandidates
  return { navRole, counts, pathname, role, viewingAs, candidates }
}

function NavTab({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      to={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'focus-ring relative flex h-full items-center gap-2 whitespace-nowrap rounded-sm px-3 text-sm transition-colors duration-fast',
        active
          ? 'font-semibold text-foreground after:absolute after:inset-x-3 after:-bottom-px after:h-[1.5px] after:rounded-full after:bg-primary'
          : 'font-medium text-muted-foreground hover:text-foreground',
      )}
    >
      {item.label}
      {item.badge ? (
        <span className="tabular rounded-full bg-primary px-1.5 py-px text-2xs font-semibold text-primary-foreground" aria-label={`${item.badge} new`}>
          {item.badge > 99 ? '99+' : item.badge}
        </span>
      ) : null}
    </Link>
  )
}

function NavMenu({ label, items, active }: { label: string; items: NavItem[]; active: boolean }) {
  const { pathname } = useLocation()
  if (items.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'focus-ring relative flex h-full items-center gap-1 whitespace-nowrap rounded-sm px-3 text-sm transition-colors duration-fast',
            active
              ? 'font-semibold text-foreground after:absolute after:inset-x-3 after:-bottom-px after:h-[1.5px] after:rounded-full after:bg-primary'
              : 'font-medium text-muted-foreground hover:text-foreground',
          )}
        >
          {label}
          <ChevronDown className="size-3.5" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="w-56 p-1.5">
        {items.map((item) => (
          <DropdownMenuItem key={item.href} asChild>
            <Link to={item.href} aria-current={isNavActive(item, pathname) ? 'page' : undefined} className={cn('flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm', isNavActive(item, pathname) && 'bg-foreground/[0.05] font-medium')}>
              <item.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              {item.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ── Topbar ──────────────────────────────────────────────────
function openCommandPalette() {
  document.dispatchEvent(new CustomEvent('toggle-command-palette'))
}

function Topbar() {
  const { notifications } = useApp()
  const { navRole, counts, pathname, role, viewingAs, candidates } = useShellNav()
  const prefix = ROLE_ROUTE[navRole]
  const { primary, more, groups } = navFor(navRole, counts, { candidates })
  const unreadNotifs = notifications.filter((n) => !n.read).length
  const navigate = useNavigate()
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  const extra: NavItem[] = [
    ...more,
    { label: 'Settings', href: `${prefix}/settings`, icon: Settings, match: ['/settings'] },
    ...(role === 'admin' && viewingAs === 'admin' && navRole !== 'admin' ? [{ label: 'Admin', href: '/admin/overview', icon: Shield }] : []),
    { label: 'Help', href: `${prefix}/help`, icon: CircleHelp, match: ['/help'] },
  ]
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-6 border-b border-[hsl(var(--surface-border))] bg-background/85 px-5 backdrop-blur-xl lg:px-7">
      <Logo />
      <nav aria-label="Main navigation" className="flex h-full min-w-0 items-stretch">
        {groups
          ? groups.map((g) => g.items.length === 1
              ? <NavTab key={g.label} item={{ ...g.items[0], label: g.label }} active={isNavActive(g.items[0], pathname)} />
              : <NavMenu key={g.label} label={g.label} items={g.items} active={g.items.some((i) => isNavActive(i, pathname))} />)
          : primary.map((item) => <NavTab key={item.href} item={item} active={isNavActive(item, pathname)} />)}
        <NavMenu label="More" items={extra} active={extra.some((i) => isNavActive(i, pathname))} />
      </nav>
      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={openCommandPalette}
          className="focus-ring mr-1 hidden h-[34px] w-56 items-center gap-2 rounded-field border border-[hsl(var(--surface-border))] px-3 text-left text-[13px] text-muted-foreground transition-colors duration-fast hover:text-foreground xl:flex"
          aria-label="Search or jump to a page"
          aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate">Search or jump to</span>
          <kbd className="rounded border border-[hsl(var(--surface-border))] px-1.5 py-0.5 font-mono text-2xs">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <span className="xl:hidden"><IconLink onClick={openCommandPalette} label="Search" count={0} icon={Search} /></span>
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
        <Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center"><BrandLoader /></div>}>
          <Outlet />
        </Suspense>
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
        <main id="main-content" className={cn('mobile-shell mx-auto w-full min-w-0 flex-1 overflow-x-clip pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] pt-4', keyboard.open ? 'pb-[calc(var(--keyboard-inset,0px)+1rem)]' : 'pb-[calc(104px+env(safe-area-inset-bottom,0px))]')}>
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
      <div className="flex min-h-dvh w-full min-w-0 flex-col bg-background">
        <AnnouncementBanner />
        <Topbar />
        <main id="main-content" className="mx-auto w-full min-w-0 max-w-[1320px] overflow-x-clip px-5 pb-28 pt-6 md:pb-16 lg:px-7 lg:pt-7">
          <IsThisYouCard />
          <WelcomePanel />
          <AnimatedOutlet />
        </main>
      </div>
      <MobileBottomNav />
      <LazyCommandPalette />
    </SidebarProvider>
  )
}
