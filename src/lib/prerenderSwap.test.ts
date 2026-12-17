import { afterEach, describe, expect, it, vi } from 'vitest'
import { releasePrerender } from './prerenderSwap'

function page(): { pre: () => HTMLElement | null; root: HTMLElement } {
  document.body.innerHTML = '<div id="prerender"><h1>Static</h1></div><div id="root"></div>'
  return { pre: () => document.getElementById('prerender'), root: document.getElementById('root')! }
}

afterEach(() => {
  document.documentElement.classList.remove('no-prerender')
  vi.useRealTimers()
})

describe('releasePrerender', () => {
  it('keeps the static page until the app has drawn a heading', async () => {
    const { pre, root } = page()
    releasePrerender()
    root.innerHTML = '<div class="spinner"></div>'
    await Promise.resolve()
    expect(pre()).not.toBeNull()
    root.innerHTML = '<h1>Live</h1>'
    await Promise.resolve()
    expect(pre()).toBeNull()
  })

  it('waits while the app is still loading its data', async () => {
    const { pre, root } = page()
    releasePrerender()
    root.innerHTML = '<h1>Live</h1><div aria-busy="true"></div>'
    await Promise.resolve()
    expect(pre()).not.toBeNull()
    root.querySelector('[aria-busy]')!.removeAttribute('aria-busy')
    await Promise.resolve()
    expect(pre()).toBeNull()
  })

  it('removes the static page at once for a signed-in visitor or a different address', () => {
    const { pre } = page()
    document.documentElement.classList.add('no-prerender')
    releasePrerender()
    expect(pre()).toBeNull()
  })

  it('never leaves the static page up for good if the app fails to draw', () => {
    vi.useFakeTimers()
    const { pre } = page()
    releasePrerender(document, 6000)
    vi.advanceTimersByTime(5999)
    expect(pre()).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(pre()).toBeNull()
  })
})
