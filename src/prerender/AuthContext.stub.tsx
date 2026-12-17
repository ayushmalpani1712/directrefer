import type { ReactNode } from 'react'

const state = { user: null, session: null, loading: false, emailVerified: false }

export function useAuth() {
  return state as never
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return <>{children}</>
}
