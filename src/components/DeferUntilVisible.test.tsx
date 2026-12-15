import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { DeferUntilVisible } from './DeferUntilVisible'

type Cb = (entries: { isIntersecting: boolean }[]) => void

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('DeferUntilVisible', () => {
  it('shows the placeholder until the area comes near the screen', () => {
    let fire: Cb = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: Cb) { fire = cb }
      observe() {}
      disconnect = disconnect
    })
    render(<DeferUntilVisible fallback={<p>placeholder</p>}><p>heavy</p></DeferUntilVisible>)
    expect(screen.getByText('placeholder')).toBeTruthy()
    expect(screen.queryByText('heavy')).toBeNull()
    act(() => fire([{ isIntersecting: true }]))
    expect(screen.getByText('heavy')).toBeTruthy()
    expect(disconnect).toHaveBeenCalled()
  })

  it('renders straight away where the browser cannot observe', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<DeferUntilVisible fallback={<p>placeholder</p>}><p>heavy</p></DeferUntilVisible>)
    expect(screen.getByText('heavy')).toBeTruthy()
  })
})
