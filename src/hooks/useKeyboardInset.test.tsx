import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useKeyboardInset } from './useKeyboardInset'

class FakeViewport extends EventTarget {
  height = 800
  offsetTop = 0
  scale = 1
}

describe('useKeyboardInset', () => {
  let vv: FakeViewport
  beforeEach(() => {
    vv = new FakeViewport()
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
  })

  it('reports the keyboard height and marks it open', () => {
    const { result } = renderHook(() => useKeyboardInset())
    expect(result.current).toEqual({ inset: 0, open: false })
    act(() => { vv.height = 460; vv.dispatchEvent(new Event('resize')) })
    expect(result.current).toEqual({ inset: 340, open: true })
    expect(document.documentElement.style.getPropertyValue('--keyboard-inset')).toBe('340px')
    expect(document.documentElement.style.getPropertyValue('--dock-space')).toBe('340px')
    act(() => { vv.height = 800; vv.dispatchEvent(new Event('resize')) })
    expect(document.documentElement.style.getPropertyValue('--dock-space')).toBe('')
  })

  it('ignores small changes such as the URL bar collapsing', () => {
    const { result } = renderHook(() => useKeyboardInset())
    act(() => { vv.height = 740; vv.dispatchEvent(new Event('resize')) })
    expect(result.current.open).toBe(false)
  })

  it('does not mistake pinch-zoom for the keyboard', () => {
    const { result } = renderHook(() => useKeyboardInset())
    act(() => { vv.scale = 2; vv.height = 400; vv.dispatchEvent(new Event('resize')) })
    expect(result.current).toEqual({ inset: 0, open: false })
  })
})
