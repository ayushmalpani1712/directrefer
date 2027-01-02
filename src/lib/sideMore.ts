const KEY = 'dr_side_more'

export function readMoreOpen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function saveMoreOpen(open: boolean): void {
  try {
    if (open) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    return
  }
}
