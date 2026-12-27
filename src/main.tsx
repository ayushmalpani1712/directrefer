import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/geist/index.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/latin-800.css'
import '@fontsource/inter/latin-900.css'
import '@fontsource/plus-jakarta-sans/latin-400.css'
import '@fontsource/plus-jakarta-sans/latin-500.css'
import '@fontsource/plus-jakarta-sans/latin-600.css'
import '@fontsource/plus-jakarta-sans/latin-700.css'
import '@fontsource/plus-jakarta-sans/latin-800.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import '@fontsource/jetbrains-mono/latin-600.css'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { reportWebVitals } from '@/lib/vitals'
import { captureInstallPrompt } from '@/lib/install'
import { markRoute } from '@/lib/routeAttr'
import { createGlobalErrorReporter } from '@/lib/globalErrors'
import { releasePrerender } from '@/lib/prerenderSwap'
import { warmFonts } from '@/lib/warmFonts'

captureInstallPrompt()

// ── Global error handlers (catch errors outside React tree) ─
const reportGlobalError = createGlobalErrorReporter((message, stack) => {
  void import('@/lib/log').then(({ logClientError }) => logClientError(message, 'window', 'error', undefined, stack))
})

window.addEventListener('error', (event) => {
  console.error('[GlobalError] Uncaught error:', event.error || event.message)
  const err = event.error instanceof Error ? event.error : null
  reportGlobalError(err?.message || String(event.message || 'Uncaught error'), err?.stack)
})

window.addEventListener('unhandledrejection', (event) => {
  console.error('[UnhandledRejection]', event.reason)
  const reason = event.reason
  reportGlobalError(reason instanceof Error ? reason.message : String(reason ?? 'Unhandled rejection'), reason instanceof Error ? reason.stack : undefined)
})

// ── TanStack Query Client ──────────────────────────────────────
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,      // 5 minutes
      gcTime: 10 * 60 * 1000,         // 10 minutes (formerly cacheTime)
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 1,
    },
  },
})

// ── Render ──────────────────────────────────────────────────
markRoute(window.location.pathname)
releasePrerender()

warmFonts()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fullScreen>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)

// ── Web Vitals ──────────────────────────────────────────────
reportWebVitals()
