import type { ProfileKind, Role } from '@/data/constants'
import { ESSENTIAL_IDS, onboardingFor, type OnboardingData, type OnboardingItem } from '@/lib/onboarding'

export type WelcomeState = { snoozedUntil: number; shownCount: number }

export const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000
export const MAX_SHOWS = 2

const EMPTY: WelcomeState = { snoozedUntil: 0, shownCount: 0 }
const key = (userId: string) => `dr_welcome_${userId}`

export function essentialsMissing(kind: ProfileKind | null, data: OnboardingData): OnboardingItem[] {
  if (kind !== 'student' && kind !== 'professional') return []
  const ids = ESSENTIAL_IDS[kind]
  return onboardingFor(kind, data).items.filter((i) => ids.includes(i.id) && !i.done)
}

export function readWelcomeState(userId: string): WelcomeState {
  try {
    const raw = localStorage.getItem(key(userId))
    if (!raw) return { ...EMPTY }
    const p = JSON.parse(raw)
    return {
      snoozedUntil: typeof p?.snoozedUntil === 'number' ? p.snoozedUntil : 0,
      shownCount: typeof p?.shownCount === 'number' ? p.shownCount : 0,
    }
  } catch {
    return { ...EMPTY }
  }
}

export function writeWelcomeState(userId: string, s: WelcomeState): void {
  try {
    localStorage.setItem(key(userId), JSON.stringify(s))
  } catch {
    return
  }
}

export function snooze(state: WelcomeState, now: number): WelcomeState {
  return { ...state, snoozedUntil: now + SNOOZE_MS }
}

export function shouldShowWelcome(args: {
  realRole: Role
  role: Role
  kind: ProfileKind | null
  loaded: boolean
  data: OnboardingData
  state: WelcomeState
  now: number
}): boolean {
  const { realRole, role, kind, loaded, data, state, now } = args
  if (!loaded) return false
  if (realRole !== 'individual') return false
  if (role !== realRole) return false
  if (state.shownCount >= MAX_SHOWS) return false
  if (now < state.snoozedUntil) return false
  return essentialsMissing(kind, data).length > 0
}
