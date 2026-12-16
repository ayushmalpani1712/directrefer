import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const db = vi.hoisted(() => ({ result: { data: null as unknown, error: null as unknown }, update: { data: [{ user_id: 'u1' }] as unknown, error: null as unknown }, calls: [] as unknown[] }))

vi.mock('@/lib/supabase', () => {
  const chain = (table: string) => ({
    select: (cols: string) => ({
      eq: (_c: string, id: string) => ({
        maybeSingle: async () => {
          db.calls.push(['select', table, cols, id])
          return db.result
        },
      }),
    }),
    update: (values: unknown) => ({
      eq: (_c: string, id: string) => ({
        select: async () => {
          db.calls.push(['update', table, values, id])
          return db.update
        },
      }),
    }),
  })
  return { supabase: { from: chain } }
})

import { useOtherRoleLanguages } from '@/hooks/useOtherRoleLanguages'

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

describe('useOtherRoleLanguages', () => {
  beforeEach(() => {
    db.calls = []
    db.result = { data: { languages: ['English — Professional'] }, error: null }
    db.update = { data: [{ user_id: 'u1' }], error: null }
  })

  it('reads the professional languages column', async () => {
    const { result } = renderHook(() => useOtherRoleLanguages('professional', 'u1'), { wrapper })
    await waitFor(() => expect(result.current.available).toBe(true))
    expect(result.current.items).toEqual(['English — Professional'])
    expect(db.calls[0]).toEqual(['select', 'profiles_professional', 'languages', 'u1'])
  })

  it('stays hidden while the column does not exist yet', async () => {
    db.result = { data: null, error: { code: '42703', message: 'column profiles_recruiter.languages does not exist' } }
    const { result } = renderHook(() => useOtherRoleLanguages('recruiter', 'u1'), { wrapper })
    await waitFor(() => expect(result.current.checked).toBe(true))
    expect(result.current.available).toBe(false)
  })

  it('treats a missing profile row as an empty list', async () => {
    db.result = { data: null, error: null }
    const { result } = renderHook(() => useOtherRoleLanguages('recruiter', 'u1'), { wrapper })
    await waitFor(() => expect(result.current.available).toBe(true))
    expect(result.current.items).toEqual([])
  })

  it('does nothing for job seekers or without a user', () => {
    renderHook(() => useOtherRoleLanguages('student', 'u1'), { wrapper })
    renderHook(() => useOtherRoleLanguages('professional', undefined), { wrapper })
    expect(db.calls).toEqual([])
  })

  it('saves the list and reports failure when no row was updated', async () => {
    const { result } = renderHook(() => useOtherRoleLanguages('recruiter', 'u1'), { wrapper })
    await waitFor(() => expect(result.current.available).toBe(true))
    let ok = false
    await act(async () => { ok = await result.current.save(['Hindi — Native']) })
    expect(ok).toBe(true)
    expect(db.calls).toContainEqual(['update', 'profiles_recruiter', { languages: ['Hindi — Native'] }, 'u1'])
    await waitFor(() => expect(result.current.items).toEqual(['Hindi — Native']))
    db.update = { data: [], error: null }
    await act(async () => { ok = await result.current.save(['Tamil']) })
    expect(ok).toBe(false)
  })
})
