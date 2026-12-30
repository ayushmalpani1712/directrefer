export const HIDE_INCOMPLETE_PROFESSIONALS = true
export const AWAY_AFTER_DAYS = 14

type Listable = { company?: string | null; designation?: string | null; listed?: boolean }
type Reachable = { lastActiveDays?: number | null; notAnswering?: boolean }

export function isListed(p: Listable): boolean {
  if (p.listed === false) return false
  if (p.listed === true) return true
  return Boolean((p.company ?? '').trim() && (p.designation ?? '').trim())
}

export function listedOnly<T extends { listed?: boolean }>(people: T[], hide: boolean = HIDE_INCOMPLETE_PROFESSIONALS): T[] {
  return hide ? people.filter((p) => p.listed !== false) : people
}

export function isAway(p: Reachable): boolean {
  return p.notAnswering === true || (typeof p.lastActiveDays === 'number' && p.lastActiveDays > AWAY_AFTER_DAYS)
}

export function hiddenReason(p: Listable & Reachable): 'incomplete' | 'not_answering' | 'away' | null {
  if (HIDE_INCOMPLETE_PROFESSIONALS && !isListed(p)) return 'incomplete'
  if (p.notAnswering === true) return 'not_answering'
  return isAway(p) ? 'away' : null
}

export function findable<T extends Listable & Reachable>(people: T[]): T[] {
  return people.filter((p) => hiddenReason(p) === null)
}
