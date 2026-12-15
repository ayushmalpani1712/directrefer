import { describe, it, expect } from 'vitest'
import { conversationToAutoOpen } from './messagesLayout'

const convs = [{ id: 'a' }, { id: 'b' }]

describe('conversationToAutoOpen', () => {
  it('opens the first conversation when the list and thread show side by side', () => {
    expect(conversationToAutoOpen('', convs, true)).toBe('a')
  })
  it('leaves the list showing on phones and tablets, so Back returns to it', () => {
    expect(conversationToAutoOpen('', convs, false)).toBeNull()
  })
  it('never replaces a conversation that is already open', () => {
    expect(conversationToAutoOpen('b', convs, true)).toBeNull()
  })
  it('does nothing when there are no conversations', () => {
    expect(conversationToAutoOpen('', [], true)).toBeNull()
  })
})
