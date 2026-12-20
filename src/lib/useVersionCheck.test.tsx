import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router'

vi.mock('sonner', () => ({ toast: { info: vi.fn() } }))

import { useVersionCheck, versionSignature } from './useVersionCheck'

let go: (to: string) => void = () => {}

function Probe({ fetchSignature, reload }: { fetchSignature: () => Promise<string | null>; reload: () => void }) {
  useVersionCheck(fetchSignature, reload)
  go = useNavigate()
  return null
}

describe('versionSignature', () => {
  it('reads the main script name from the page', () => {
    expect(versionSignature('<script type="module" crossorigin src="/assets/index-abc.js"></script>')).toBe('index-abc.js')
    expect(versionSignature('<p>nothing</p>')).toBeNull()
  })
})

describe('useVersionCheck', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  async function mount(signatures: string[]) {
    let i = 0
    const fetchSignature = vi.fn(async () => signatures[Math.min(i++, signatures.length - 1)])
    const reload = vi.fn()
    render(<MemoryRouter initialEntries={['/a']}><Probe fetchSignature={fetchSignature} reload={reload} /></MemoryRouter>)
    await act(async () => { await vi.advanceTimersByTimeAsync(10) })
    return { reload, fetchSignature }
  }

  it('does not reload on a page change while the version is current', async () => {
    const { reload } = await mount(['v1', 'v1'])
    await act(async () => { await vi.advanceTimersByTimeAsync(5 * 60 * 1000 + 10) })
    await act(async () => { go('/b') })
    expect(reload).not.toHaveBeenCalled()
  })

  it('loads the new version on the next page change once one is out', async () => {
    const { reload } = await mount(['v1', 'v2'])
    await act(async () => { await vi.advanceTimersByTimeAsync(5 * 60 * 1000 + 10) })
    expect(reload).not.toHaveBeenCalled()
    await act(async () => { go('/b') })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('checks again when the tab is opened after a while', async () => {
    const { fetchSignature } = await mount(['v1', 'v1'])
    await act(async () => { await vi.advanceTimersByTimeAsync(61 * 1000) })
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await vi.advanceTimersByTimeAsync(10) })
    expect(fetchSignature).toHaveBeenCalledTimes(2)
  })
})
