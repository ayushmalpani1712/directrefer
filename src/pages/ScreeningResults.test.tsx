import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'

const state: { attempts: unknown[] } = { attempts: [] }

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }))
vi.mock('@/lib/supabase', () => {
  const builder = (table: string) => {
    const b: Record<string, unknown> = {}
    const result = () => table === 'jobs'
      ? { data: { title: 'Backend Engineer' }, error: null }
      : table === 'screening_attempts' ? { data: state.attempts, error: null } : { data: [], error: null }
    for (const m of ['select', 'eq', 'order', 'in', 'or']) b[m] = () => b
    b.maybeSingle = () => Promise.resolve(result())
    b.then = (res: (v: unknown) => unknown) => Promise.resolve(result()).then(res)
    return b
  }
  return { supabase: { from: (t: string) => builder(t) } }
})

import ScreeningResults from './ScreeningResults'

const open = () => render(
  <MemoryRouter initialEntries={['/job-seeker/screening-results/job-1']}>
    <Routes><Route path="/job-seeker/screening-results/:jobId" element={<ScreeningResults />} /></Routes>
  </MemoryRouter>,
)
const at = (msAgo: number) => new Date(Date.now() - msAgo).toISOString()
const r = (id: string, created_at: string, extra: Record<string, unknown> = {}) => ({ id, score: null, max_score: null, passed: false, evidence: {}, reviewed_at: null, reviewed_by: null, created_at, ...extra })

describe('ScreeningResults', () => {
  beforeEach(() => { state.attempts = [] })

  it('does not congratulate when only one answer of several was passed', async () => {
    state.attempts = [
      r('a', at(1000), { score: 100, passed: true, reviewed_at: at(500) }),
      r('b', at(2000), { score: 0, passed: false, reviewed_at: at(500) }),
      r('c', at(3000), { score: 0, passed: false, reviewed_at: at(500) }),
    ]
    open()
    expect(await screen.findByText('You did not pass this time. You can retake after the cooldown period.')).toBeTruthy()
    expect(screen.queryByText(/Congratulations/)).toBeNull()
    expect(screen.getByText('Failed')).toBeTruthy()
  })

  it('keeps saying awaiting review while a reviewer has marked only some answers', async () => {
    state.attempts = [r('a', at(1000), { score: 0, passed: false, reviewed_at: at(500) }), r('b', at(2000))]
    open()
    expect(await screen.findByText('Your answers are with a reviewer. Your result will show here.')).toBeTruthy()
    expect(screen.queryByText('Failed')).toBeNull()
  })

  it('shows an unreviewed submission as one attempt awaiting review, not as a failure', async () => {
    state.attempts = [r('c', at(1000)), r('b', at(2000)), r('a', at(3000))]
    open()
    expect(await screen.findByRole('heading', { name: 'Screening Results' })).toBeTruthy()
    expect(screen.getByText('Attempts').previousElementSibling?.textContent).toBe('1')
    expect(screen.getAllByText('Awaiting review').length).toBeGreaterThan(0)
    expect(screen.getByText('Your answers are with a reviewer. Your result will show here.')).toBeTruthy()
    expect(screen.queryByText(/You did not pass/)).toBeNull()
    expect(screen.queryByText('Failed')).toBeNull()
    expect(document.body.textContent).not.toMatch(/NaN|null%|-Infinity/)
  })

  it('shows the reviewed score and result for a reviewed submission', async () => {
    state.attempts = [r('b', at(1000), { score: 72, passed: true, reviewed_at: at(500) }), r('a', at(2000), { score: 72, passed: true, reviewed_at: at(500) })]
    open()
    expect(await screen.findByText('Congratulations! You passed the screening.')).toBeTruthy()
    expect(screen.getAllByText('72%').length).toBeGreaterThan(0)
    expect(screen.getByText('Attempts').previousElementSibling?.textContent).toBe('1')
    expect(screen.getByText('Passed')).toBeTruthy()
  })
})
