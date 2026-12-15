import { describe, it, expect } from 'vitest'
import { needsReadMark } from './messagesRead'

describe('needsReadMark', () => {
  it('marks the open thread read when new messages arrive in it', () => {
    expect(needsReadMark('c1', 2, true)).toBe(true)
  })

  it('does nothing when the open thread has nothing unread', () => {
    expect(needsReadMark('c1', 0, true)).toBe(false)
  })

  it('does nothing without an open thread', () => {
    expect(needsReadMark(null, 3, true)).toBe(false)
  })

  it('leaves messages unread while the app is in the background', () => {
    expect(needsReadMark('c1', 3, false)).toBe(false)
  })
})
