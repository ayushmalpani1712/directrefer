import { describe, it, expect } from 'vitest'
import { profileStrengthItems } from './ProfileSidebar'

describe('profileStrengthItems', () => {
  it('reflects the real profile, with no always-done or never-done items', () => {
    const empty = profileStrengthItems({ headline: '', skillsCount: 0, hasExperience: false, hasEducation: false })
    expect(empty.every((i) => !i.done)).toBe(true)
    const full = profileStrengthItems({ headline: 'SDE', skillsCount: 3, hasExperience: true, hasEducation: true, resumeFile: { name: 'r.pdf', size: '', date: '' } })
    expect(full.every((i) => i.done)).toBe(true)
  })
  it('needs three skills', () => {
    expect(profileStrengthItems({ headline: '', skillsCount: 2, hasExperience: false, hasEducation: false }).find((i) => i.section === 'skills')?.done).toBe(false)
  })
})
