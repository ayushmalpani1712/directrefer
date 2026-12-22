import { describe, it, expect, vi } from 'vitest'
import src from '../context/AuthContext.tsx?raw'
import { afterAuthLock } from '@/lib/authListener'

describe('afterAuthLock', () => {
  it('returns at once and runs the work on a later turn, so the sign-in lock is free first', async () => {
    const order: string[] = []
    afterAuthLock(async () => { order.push('work') })
    order.push('returned')
    await new Promise((r) => setTimeout(r, 5))
    expect(order).toEqual(['returned', 'work'])
  })

  it('reports a failure instead of leaving an unhandled rejection', async () => {
    const onError = vi.fn()
    afterAuthLock(async () => { throw new Error('boom') }, onError)
    await new Promise((r) => setTimeout(r, 5))
    expect(onError).toHaveBeenCalledTimes(1)
  })
})

describe('the sign-in listener', () => {
  it('never waits on database calls from inside the listener itself', () => {
    expect(src).not.toMatch(/onAuthStateChange\(\s*async/)
    expect(src).toMatch(/onAuthStateChange\(\(event, s\) => \{[\s\S]{0,900}afterAuthLock\(/)
  })
})
