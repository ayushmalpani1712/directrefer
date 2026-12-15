import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: vi.fn() } } }))

import { getViewableFileUrl } from './fileUrl'

describe('getViewableFileUrl', () => {
  it('passes ordinary web links through', async () => {
    expect(await getViewableFileUrl('https://example.com/cv.pdf')).toBe('https://example.com/cv.pdf')
  })

  it('refuses script links stored as attachments', async () => {
    await expect(getViewableFileUrl('javascript:alert(1)')).rejects.toThrow('not safe')
  })
})
