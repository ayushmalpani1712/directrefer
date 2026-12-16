import { describe, it, expect, vi, beforeEach } from 'vitest'

const writes: { table: string; patch: Record<string, unknown>; filter: string }[] = []
let fail = false

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      update: (patch: Record<string, unknown>) => ({
        eq: async (c: string, v: string) => {
          writes.push({ table, patch, filter: `${c}=${v}` })
          return { error: fail ? { message: 'denied' } : null }
        },
      }),
    }),
  },
}))

import { saveBannerTheme, saveShowOnFind } from './profileSettings'

beforeEach(() => { writes.length = 0; fail = false })

describe('profile settings writes', () => {
  it('saves the banner theme on the signed-in user only', async () => {
    expect(await saveBannerTheme('u1', 'ocean')).toBe(true)
    expect(writes).toEqual([{ table: 'users', patch: { banner_theme: 'ocean' }, filter: 'id=u1' }])
  })
  it('saves the find-page visibility on the professional profile', async () => {
    expect(await saveShowOnFind('u1', false)).toBe(true)
    expect(writes).toEqual([{ table: 'profiles_professional', patch: { show_on_find: false }, filter: 'user_id=u1' }])
  })
  it('reports failure so the page can undo and tell the user', async () => {
    fail = true
    expect(await saveBannerTheme('u1', null)).toBe(false)
    expect(await saveShowOnFind('u1', true)).toBe(false)
  })
})
