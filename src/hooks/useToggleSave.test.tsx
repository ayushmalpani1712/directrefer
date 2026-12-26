import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useToggleSave } from './useToggleSave'

describe('useToggleSave', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('shows Saved after a good save, then clears', async () => {
    const apply = vi.fn()
    const { result } = renderHook(() => useToggleSave(async () => true, apply))
    await act(async () => { await result.current.run(true) })
    expect(apply).toHaveBeenCalledWith(true)
    expect(result.current.state).toBe('saved')
    act(() => { vi.advanceTimersByTime(2600) })
    expect(result.current.state).toBe('idle')
  })
  it('puts the switch back when the save fails or throws', async () => {
    const apply = vi.fn()
    const { result } = renderHook(() => useToggleSave(async () => false, apply))
    await act(async () => { await result.current.run(true) })
    expect(apply.mock.calls).toEqual([[true], [false]])
    expect(result.current.state).toBe('failed')
    const thrown = renderHook(() => useToggleSave(async () => { throw new Error('x') }, apply))
    await act(async () => { await thrown.result.current.run(false) })
    expect(thrown.result.current.state).toBe('failed')
  })
})
