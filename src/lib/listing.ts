export const HIDE_INCOMPLETE_PROFESSIONALS = false

export function isListed(p: { company?: string | null; designation?: string | null; listed?: boolean }): boolean {
  if (p.listed === false) return false
  if (p.listed === true) return true
  return Boolean((p.company ?? '').trim() && (p.designation ?? '').trim())
}

export function listedOnly<T extends { listed?: boolean }>(people: T[], hide: boolean = HIDE_INCOMPLETE_PROFESSIONALS): T[] {
  return hide ? people.filter((p) => p.listed !== false) : people
}
