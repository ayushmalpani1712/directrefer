import { describe, it, expect } from 'vitest'
import { settleSentMessage } from './settleSentMessage'

const conv = (messages: { id: string }[], lastMessage = 'hi') => ({ id: 'c1', lastMessage, messages })

describe('settleSentMessage', () => {
  it('swaps the temporary id for the saved one', () => {
    const out = settleSentMessage([conv([{ id: 'mm-1' }])], 'c1', 'mm-1', { id: 'real-1' }, 'before')
    expect(out.ok).toBe(true)
    expect(out.conversations[0].messages.map((m) => m.id)).toEqual(['real-1'])
  })

  it('removes the bubble and restores the preview when nothing was saved', () => {
    const out = settleSentMessage([conv([{ id: 'old' }, { id: 'mm-1' }], 'new text')], 'c1', 'mm-1', null, 'before')
    expect(out.ok).toBe(false)
    expect(out.conversations[0].messages.map((m) => m.id)).toEqual(['old'])
    expect(out.conversations[0].lastMessage).toBe('before')
  })

  it('leaves other conversations alone', () => {
    const other = { id: 'c2', lastMessage: 'x', messages: [{ id: 'mm-1' }] }
    const out = settleSentMessage([other], 'c1', 'mm-1', null, 'before')
    expect(out.conversations[0]).toBe(other)
  })
})
