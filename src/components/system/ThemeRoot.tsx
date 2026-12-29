import { useEffect, type ReactNode } from 'react'
import { ThemeProvider } from 'next-themes'

const THEME_COLOR = '#0a0d12'

export function forcedThemeFor(): 'dark' {
  return 'dark'
}

function ThemeColorSync() {
  useEffect(() => {
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', THEME_COLOR))
  }, [])
  return null
}

export function ThemeRoot({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      forcedTheme={forcedThemeFor()}
      disableTransitionOnChange
    >
      <ThemeColorSync />
      {children}
    </ThemeProvider>
  )
}
