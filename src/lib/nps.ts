const NPS_STORAGE_KEY = 'directrefer_nps_submitted'

export function shouldAskNps(): boolean {
  try {
    return localStorage.getItem(NPS_STORAGE_KEY) !== 'true'
  } catch {
    return false
  }
}

export function markNpsSubmitted(): void {
  try {
    localStorage.setItem(NPS_STORAGE_KEY, 'true')
  } catch {
    return
  }
}
