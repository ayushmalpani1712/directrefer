export interface ProfileLinks {
  linkedin: string
  github: string
  website: string
}

export function linksToSave(form: ProfileLinks, saved: ProfileLinks): ProfileLinks | null {
  const next = { ...saved }
  let changed = false
  for (const key of ['linkedin', 'github', 'website'] as const) {
    const value = form[key].trim()
    if (value && value !== (saved[key] || '')) {
      next[key] = value
      changed = true
    }
  }
  return changed ? next : null
}
