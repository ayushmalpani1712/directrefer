import { describe, it, expect } from 'vitest'
import { rememberPushFor, takePushResume } from './pushResume'

function memory() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v) },
    removeItem: (k: string) => { m.delete(k) },
  }
}

describe('push resume after an idle sign-out', () => {
  it('turns push back on for the same user once', () => {
    const s = memory()
    rememberPushFor('u1', s)
    expect(takePushResume('u1', 'granted', s)).toBe(true)
    expect(takePushResume('u1', 'granted', s)).toBe(false)
  })

  it('never resumes for a different user, and forgets the marker', () => {
    const s = memory()
    rememberPushFor('u1', s)
    expect(takePushResume('u2', 'granted', s)).toBe(false)
    expect(takePushResume('u1', 'granted', s)).toBe(false)
  })

  it('does not resume when the browser permission was withdrawn', () => {
    const s = memory()
    rememberPushFor('u1', s)
    expect(takePushResume('u1', 'default', s)).toBe(false)
  })
})
