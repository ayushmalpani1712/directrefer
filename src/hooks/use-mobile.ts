import * as React from "react"

const MOBILE_BREAKPOINT = 768
const COMPACT_SHELL_BREAKPOINT = 1024

function useBelow(breakpoint: number) {
  const [isMobile, setIsMobile] = React.useState(() => typeof window !== "undefined" && window.innerWidth < breakpoint)

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`)
    const onChange = () => {
      setIsMobile(window.innerWidth < breakpoint)
    }
    mql.addEventListener("change", onChange)
    setIsMobile(window.innerWidth < breakpoint)
    return () => mql.removeEventListener("change", onChange)
  }, [breakpoint])

  return isMobile
}

export function useIsMobile() {
  return useBelow(MOBILE_BREAKPOINT)
}

export function useCompactShell() {
  return useBelow(COMPACT_SHELL_BREAKPOINT)
}

export const useMobile = useIsMobile
