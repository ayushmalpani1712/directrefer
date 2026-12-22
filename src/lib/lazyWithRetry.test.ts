import { describe, it, expect, vi, beforeEach } from 'vitest'
import { loadWithRetry, loadOptional, CHUNK_RELOAD_KEY, CHUNK_RELOAD_GAP_MS } from '@/lib/lazyWithRetry'

const chunkError = () => new TypeError('Failed to fetch dynamically imported module: https://x/assets/A-1.js')
const Comp = () => null
const NOW = 1_800_000_000_000

beforeEach(() => sessionStorage.clear())

describe('loadWithRetry', () => {
  it('returns the module when it loads', async () => {
    const reload = vi.fn()
    expect(await loadWithRetry(async () => ({ default: Comp }), reload, () => NOW)).toEqual({ default: Comp })
    expect(reload).not.toHaveBeenCalled()
  })

  it('reloads the page once when a file cannot be fetched', async () => {
    const reload = vi.fn()
    await loadWithRetry(() => Promise.reject(chunkError()), reload, () => NOW)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe(String(NOW))
  })

  it('does not reload again right after a reload, even if other files loaded fine in between', async () => {
    const reload = vi.fn()
    await loadWithRetry(() => Promise.reject(chunkError()), reload, () => NOW)
    await loadWithRetry(async () => ({ default: Comp }), reload, () => NOW + 500)
    await expect(loadWithRetry(() => Promise.reject(chunkError()), reload, () => NOW + 1000)).rejects.toThrow('Failed to fetch')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('may reload again much later, for the next release', async () => {
    const reload = vi.fn()
    await loadWithRetry(() => Promise.reject(chunkError()), reload, () => NOW)
    await loadWithRetry(() => Promise.reject(chunkError()), reload, () => NOW + CHUNK_RELOAD_GAP_MS + 1)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('reloads once when a file never finishes loading, instead of waiting forever', async () => {
    const reload = vi.fn()
    await loadWithRetry(() => new Promise(() => {}), reload, () => NOW, 20)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('gives up with an error when a file hangs again right after a reload', async () => {
    const reload = vi.fn()
    await loadWithRetry(() => new Promise(() => {}), reload, () => NOW, 20)
    await expect(loadWithRetry(() => new Promise(() => {}), reload, () => NOW + 1000, 20)).rejects.toThrow('Loading chunk timed out')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('passes other errors through without reloading', async () => {
    const reload = vi.fn()
    await expect(loadWithRetry(() => Promise.reject(new Error('boom')), reload, () => NOW)).rejects.toThrow('boom')
    expect(reload).not.toHaveBeenCalled()
  })
})

describe('loadOptional', () => {
  it('renders nothing when an optional part cannot be loaded, and never reloads or throws', async () => {
    const mod = await loadOptional(() => Promise.reject(chunkError()))
    expect((mod.default as () => null)()).toBeNull()
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBeNull()
  })

  it('returns the part when it loads', async () => {
    expect(await loadOptional(async () => ({ default: Comp }))).toEqual({ default: Comp })
  })
})
