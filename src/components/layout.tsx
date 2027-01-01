import { lazy, Suspense, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { BrandLoader } from '@/components/ds/BrandLoader'
import { MotionConfig } from 'framer-motion'

import { AnnouncementBanner } from '@/components/AnnouncementBanner'
import { IsThisYouCard } from '@/components/IsThisYouCard'
import { WelcomePanel } from '@/components/WelcomePanel'
import { Logo } from '@/components/Logo'
import { Sidebar } from '@/components/Sidebar'
import { cn } from '@/lib/utils'
import { MobileBottomNav } from '@/components/MobileBottomNav'
import { useCompactShell } from '@/hooks/use-mobile'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import { isStandalone } from '@/lib/install'
import { MobileHeader } from '@/components/mobile/MobileHeader'
import { SkipToContent } from '@/components/SkipToContent'

export { Logo }

// ── Command palette (inlined lazy) ─────────────────────────
const LazyCommandPaletteInner = lazy(() => import('./CommandPaletteInner'))

function LazyCommandPalette() {
  return (
    <Suspense fallback={null}>
      <LazyCommandPaletteInner />
    </Suspense>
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
  const compact = useCompactShell()
  const keyboard = useKeyboardInset()

  if (compact) {
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <SkipToContent />
        <AnnouncementBanner />
        <MobileHeader />
        <main id="main-content" className={cn('mobile-shell mx-auto w-full min-w-0 flex-1 overflow-x-clip pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] pt-5 md:px-5', keyboard.open ? 'pb-[calc(var(--keyboard-inset,0px)+1rem)]' : 'pb-[calc(104px+env(safe-area-inset-bottom,0px))]')}>
          <IsThisYouCard />
          <WelcomePanel />
          <AnimatedOutlet />
        </main>
        {!keyboard.open && <MobileBottomNav />}
        <LazyCommandPalette />
      </div>
    )
  }

  return (
    <div className="grid min-h-dvh grid-cols-[252px_minmax(0,1fr)] bg-v3-grey [--header-height:0px]">
      <SkipToContent />
      <Sidebar />
      <div className="my-2.5 mr-2.5 min-w-0 rounded-3xl border border-v3-line bg-background shadow-xs">
        <AnnouncementBanner />
        <main id="main-content" className="mx-auto w-full min-w-0 max-w-[1160px] overflow-x-clip px-7 pb-14 pt-8">
          <IsThisYouCard />
          <WelcomePanel />
          <AnimatedOutlet />
        </main>
      </div>
      <LazyCommandPalette />
    </div>
  )
}
