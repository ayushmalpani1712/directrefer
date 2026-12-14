import { describe, it, expect, vi } from 'vitest'
import { selectIn, IN_CHUNK } from './chunkedIn'

describe('selectIn', () => {
  it('splits long id lists into chunks of at most 100 and merges rows', async () => {
    const ids = Array.from({ length: 250 }, (_, i) => `u${i}`)
    const seen: number[] = []
    const run = vi.fn(async (chunk: string[]) => {
      seen.push(chunk.length)
      return { data: chunk.map((id) => ({ id })), error: null }
    })
    const res = await selectIn(ids, run)
    expect(IN_CHUNK).toBe(100)
    expect(seen).toEqual([100, 100, 50])
    expect(res.data).toHaveLength(250)
    expect(res.error).toBeNull()
  })

  it('dedupes ids and skips the call for an empty list', async () => {
    const run = vi.fn(async (chunk: string[]) => ({ data: chunk.map((id) => ({ id })), error: null }))
    expect((await selectIn([], run)).data).toEqual([])
    expect(run).not.toHaveBeenCalled()
    await selectIn(['a', 'a', 'b'], run)
    expect(run).toHaveBeenCalledWith(['a', 'b'])
  })

  it('returns the first error', async () => {
    const run = vi.fn(async () => ({ data: null, error: { message: 'boom' } }))
    const res = await selectIn(['a'], run)
    expect(res.error).toEqual({ message: 'boom' })
  })
})
