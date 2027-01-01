import { useEffect, type ReactNode } from 'react'
import { ThemeProvider } from 'next-themes'

const THEME_COLOR = '#ffffff'

export function forcedThemeFor(): 'light' {
  return 'light'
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
      defaultTheme="light"
      enableSystem={false}
      forcedTheme={forcedThemeFor()}
      disableTransitionOnChange
    >
      <ThemeColorSync />
      {children}
    </ThemeProvider>
  )
}
