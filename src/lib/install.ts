import { hasCookieConsent } from '@/lib/cookie-consent'
export const SNOOZE_MS = 14 * 86_400_000
const VISITS_KEY = 'dr_visits'
const SNOOZE_KEY = 'dr_install_snooze_until'
const LEGACY_DISMISSED_KEY = 'pwa_install_dismissed'
export const INSTALLED_KEY = 'pwa_installed'

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface InstallState {
  signedIn: boolean
  visits: number
  snoozedUntil: number
  standalone: boolean
  installed: boolean
  now: number
}

export function installEligible(s: InstallState): boolean {
  if (s.standalone || s.installed || !s.signedIn) return false
  if (s.visits < 2) return false
  return s.now >= s.snoozedUntil
}

export type IosMode = 'safari' | 'other-browser' | 'not-ios'

export function iosInstallMode(ua: string, platform = '', touchPoints = 0): IosMode {
  const ios = /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && touchPoints > 1)
  if (!ios) return 'not-ios'
  return /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) ? 'other-browser' : 'safari'
}

export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

let captured: BeforeInstallPromptEvent | null = null

export function captureInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    captured = e as BeforeInstallPromptEvent
    window.dispatchEvent(new Event('dr:installable'))
  })
  window.addEventListener('appinstalled', () => {
    captured = null
    try { localStorage.setItem(INSTALLED_KEY, 'true') } catch { void 0 }
  })
  try {
    if (hasCookieConsent() && !sessionStorage.getItem(VISITS_KEY)) {
      sessionStorage.setItem(VISITS_KEY, '1')
      localStorage.setItem(VISITS_KEY, String(Number(localStorage.getItem(VISITS_KEY) || '0') + 1))
    }
  } catch { void 0 }
}

export function capturedInstallPrompt(): BeforeInstallPromptEvent | null {
  return captured
}

export function clearCapturedInstallPrompt(): void {
  captured = null
}

export function readInstallState(signedIn: boolean, now = Date.now()): InstallState {
  let visits = 0
  let snoozedUntil = 0
  let installed = false
  try {
    visits = Number(localStorage.getItem(VISITS_KEY) || '0')
    if (localStorage.getItem(LEGACY_DISMISSED_KEY)) {
      localStorage.removeItem(LEGACY_DISMISSED_KEY)
      localStorage.setItem(SNOOZE_KEY, String(now + SNOOZE_MS))
    }
    snoozedUntil = Number(localStorage.getItem(SNOOZE_KEY) || '0')
    installed = localStorage.getItem(INSTALLED_KEY) === 'true'
  } catch { void 0 }
  return { signedIn, visits, snoozedUntil, standalone: isStandalone(), installed, now }
}

export function snoozeInstall(now = Date.now()): void {
  try { localStorage.setItem(SNOOZE_KEY, String(now + SNOOZE_MS)) } catch { void 0 }
}
