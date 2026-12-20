import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

const upserts: unknown[] = []
vi.mock('@/lib/supabase', () => {
  const q = {
    select: () => q,
    limit: () => Promise.resolve({ error: null }),
    upsert: (row: unknown) => { upserts.push(row); return Promise.resolve({ error: null }) },
    delete: () => q,
    eq: () => Promise.resolve({ error: null }),
  }
  return { supabase: { from: () => q } }
})

import { useProfileDraft } from './useProfileDraft'

describe('useProfileDraft', () => {
  beforeEach(() => { upserts.length = 0; vi.useFakeTimers() })
  afterEach(() => vi.useRealTimers())

  it('does not save a draft just because the profile was viewed', async () => {
    renderHook(() => useProfileDraft('u1', { name: 'Asha' }, false))
    await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
    expect(upserts).toHaveLength(0)
  })

  it('saves a draft while the user is editing', async () => {
    renderHook(() => useProfileDraft('u1', { name: 'Asha' }, true))
    await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
    expect(upserts).toHaveLength(1)
  })
})

describe('draftDiffers', () => {
  it('ignores a draft identical to the saved profile', async () => {
    const { draftDiffers } = await import('./useProfileDraft')
    expect(draftDiffers({ name: 'Asha', headline: 'SDE' }, { name: 'Asha', headline: 'SDE', location: 'Pune' })).toBe(false)
    expect(draftDiffers({ name: 'Asha K' }, { name: 'Asha' })).toBe(true)
  })
})

describe('draftIsStale', () => {
  it('treats a draft older than a day as stale and a recent one as fresh', async () => {
    const { draftIsStale, DRAFT_MAX_AGE_MS } = await import('./useProfileDraft')
    const now = Date.parse('2026-12-21T12:00:00Z')
    expect(draftIsStale('2026-12-04T10:00:00Z', now)).toBe(true)
    expect(draftIsStale(new Date(now - DRAFT_MAX_AGE_MS + 1000).toISOString(), now)).toBe(false)
    expect(draftIsStale(null, now)).toBe(false)
    expect(draftIsStale('not a date', now)).toBe(false)
  })
})
