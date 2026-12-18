import { describe, it, expect } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useBusy } from './useBusy'

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((r) => { resolve = r })
  return { promise, resolve }
}

describe('useBusy', () => {
  it('is busy while the action runs and free afterwards', async () => {
    const d = deferred()
    const { result } = renderHook(() => useBusy())
    let done: Promise<unknown>
    act(() => { done = result.current.run(() => d.promise) })
    expect(result.current.busy).toBe(true)
    await act(async () => { d.resolve(); await done })
    expect(result.current.busy).toBe(false)
  })
  it('ignores a second click while the first is still running', async () => {
    const d = deferred()
    let calls = 0
    const { result } = renderHook(() => useBusy())
    let first: Promise<unknown>
    act(() => { first = result.current.run(() => { calls++; return d.promise }) })
    await act(async () => { await result.current.run(async () => { calls++ }) })
    expect(calls).toBe(1)
    await act(async () => { d.resolve(); await first })
  })
  it('tracks which row is busy and frees it when the action fails', async () => {
    const { result } = renderHook(() => useBusy())
    const d = deferred()
    let p: Promise<unknown>
    act(() => { p = result.current.run(() => d.promise, 'row-2') })
    expect(result.current.busyKey).toBe('row-2')
    await act(async () => { d.resolve(); await p })
    await act(async () => { await result.current.run(async () => { throw new Error('x') }, 'row-3').catch(() => {}) })
    expect(result.current.busy).toBe(false)
    expect(result.current.busyKey).toBeNull()
  })
})
