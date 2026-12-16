import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'sam@acme.com', user_metadata: { full_name: 'Sam Lee' } },
  }),
}))
vi.mock('@/context/AppContext', () => ({
  useApp: () => ({
    role: 'recruiter',
    professionals: [],
    student: null,
    updateProfessional: vi.fn(),
    updateRecruiter: vi.fn(),
  }),
}))
vi.mock('@/hooks/useQueryHooks', () => ({ useCompanies: () => ({ data: [] }) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { useConfirmCard } from '@/hooks/useConfirmCard'

describe('useConfirmCard', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('is pending when the pending flag is set and not done', async () => {
    localStorage.setItem('dr_confirm_pending', '1')
    const { result } = renderHook(() => useConfirmCard())
    await waitFor(() => expect(result.current.pending).toBe(true))
    expect(result.current.name).toBe('Sam Lee')
  })

  it('is not pending without the pending flag', () => {
    const { result } = renderHook(() => useConfirmCard())
    expect(result.current.pending).toBe(false)
  })

  it('dismiss sets the done flag and clears pending', async () => {
    localStorage.setItem('dr_confirm_pending', '1')
    const { result } = renderHook(() => useConfirmCard())
    await waitFor(() => expect(result.current.pending).toBe(true))
    act(() => result.current.dismiss())
    expect(localStorage.getItem('dr_confirm_done')).toBe('1')
    expect(localStorage.getItem('dr_confirm_pending')).toBeNull()
    expect(result.current.pending).toBe(false)
  })
})
