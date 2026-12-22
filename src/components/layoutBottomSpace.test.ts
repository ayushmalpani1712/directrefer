import { describe, it, expect } from 'vitest'
import layout from './layout.tsx?raw'
import css from '../index.css?raw'

describe('room under the page for the floating bottom bar', () => {
  it('uses the one shared bottom-space rule in both app layouts', () => {
    expect(layout.match(/pb-nav-safe/g)?.length).toBe(2)
    expect(layout).not.toMatch(/pb-28|pb-\[calc\(104px/)
  })

  it('reserves the bar height plus its gap and the phone safe area, and less on wide screens with no bar', () => {
    expect(css).toMatch(/\.pb-nav-safe\s*\{\s*padding-bottom:\s*calc\(104px \+ env\(safe-area-inset-bottom, 0px\)\)/)
    expect(css).toMatch(/@media \(min-width: 768px\)\s*\{\s*\.pb-nav-safe\s*\{\s*padding-bottom:\s*4rem/)
  })
})
