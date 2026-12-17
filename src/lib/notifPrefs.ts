export type LocalNotifPref = 'notification_sound' | 'referral_updates' | 'new_messages'

const KEY = 'dr_notif_prefs'
const LEGACY_SOUND_KEY = 'dr_notif_prefs_sound'

function read(): Partial<Record<LocalNotifPref, boolean>> {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function localNotifPref(key: LocalNotifPref): boolean {
  try {
    const value = read()[key]
    if (typeof value === 'boolean') return value
    if (key === 'notification_sound') return localStorage.getItem(LEGACY_SOUND_KEY) !== 'false'
  } catch {
    return true
  }
  return true
}

export function setLocalNotifPref(key: LocalNotifPref, value: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [key]: value }))
  } catch {
    return
  }
}
