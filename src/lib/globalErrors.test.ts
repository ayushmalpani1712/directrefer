import { describe, it, expect } from 'vitest'
import { createGlobalErrorReporter } from './globalErrors'

describe('createGlobalErrorReporter', () => {
  it('reports each distinct error once', () => {
    const sent: string[] = []
    const report = createGlobalErrorReporter((m) => sent.push(m), 10)
    report('boom')
    report('boom')
    report('other')
    expect(sent).toEqual(['boom', 'other'])
  })

  it('stops after the per-session limit', () => {
    const sent: string[] = []
    const report = createGlobalErrorReporter((m) => sent.push(m), 3)
    for (let i = 0; i < 10; i++) report(`e${i}`)
    expect(sent).toEqual(['e0', 'e1', 'e2'])
  })

  it('trims very long messages', () => {
    const sent: string[] = []
    const report = createGlobalErrorReporter((m) => sent.push(m), 3)
    report('x'.repeat(5000))
    expect(sent[0].length).toBe(500)
  })
})
