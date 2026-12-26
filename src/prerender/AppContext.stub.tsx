import type { ReactNode } from 'react'

const state = {
  authed: false,
  role: 'individual',
  viewingAs: 'student',
  roleLoaded: true,
  roleUnknown: false,
  student: null,
  requests: [],
  visibleProfessionals: [],
  professionals: [],
  notifications: [],
}

export function useApp() {
  return state as never
}

export function useAppSelector<T>(selector: (s: never) => T): T {
  return selector(state as never)
}

export function AppProvider({ children }: { children: ReactNode }) {
  return <>{children}</>
}
