import { useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { ThemeProvider, useTheme } from 'next-themes'

export const DARK_ONLY_PATHS = new Set(['/login'])

const THEME_COLORS: Record<string, string> = { light: '#FAFAFA', dark: '#0A0A0F' }

export function forcedThemeFor(pathname: string): 'dark' | undefined {
  return DARK_ONLY_PATHS.has(pathname) ? 'dark' : undefined
}

function ThemeColorSync() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    const color = THEME_COLORS[resolvedTheme ?? 'light'] ?? THEME_COLORS.light
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color))
  }, [resolvedTheme])
  return null
}

export function ThemeRoot({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      forcedTheme={forcedThemeFor(pathname)}
      disableTransitionOnChange
    >
      <ThemeColorSync />
      {children}
    </ThemeProvider>
  )
}
