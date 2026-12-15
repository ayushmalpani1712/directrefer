import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'

const signOut = vi.fn(async () => {})
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, signOut }),
}))

import { SessionTimeout } from './SessionTimeout'

const MIN = 60 * 1000

function otherTabActivity() {
  const value = String(Date.now())
  localStorage.setItem('dr_last_activity', value)
  window.dispatchEvent(new StorageEvent('storage', { key: 'dr_last_activity', newValue: value }))
}

describe('SessionTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    signOut.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('signs out this device only after 35 idle minutes', async () => {
    render(<SessionTimeout />)
    await act(async () => { vi.advanceTimersByTime(35 * MIN + 2000) })
    expect(signOut).toHaveBeenCalledWith({ scope: 'local', resumePush: true })
  })

  it('warns at 30 idle minutes', async () => {
    render(<SessionTimeout />)
    await act(async () => { vi.advanceTimersByTime(30 * MIN + 1000) })
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    expect(signOut).not.toHaveBeenCalled()
  })

  it('does not sign out when another tab was active at minute 34', async () => {
    render(<SessionTimeout />)
    await act(async () => { vi.advanceTimersByTime(34 * MIN) })
    await act(async () => { otherTabActivity() })
    await act(async () => { vi.advanceTimersByTime(1 * MIN + 2000) })
    expect(signOut).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('re-reads shared activity before signing out even without a storage event', async () => {
    render(<SessionTimeout />)
    await act(async () => { vi.advanceTimersByTime(34 * MIN) })
    localStorage.setItem('dr_last_activity', String(Date.now()))
    await act(async () => { vi.advanceTimersByTime(1 * MIN + 2000) })
    expect(signOut).not.toHaveBeenCalled()
  })
})
