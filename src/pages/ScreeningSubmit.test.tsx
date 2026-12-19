import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'

const state: { job: { title: string } | null; criteria: unknown[]; criteriaFilter: string } = { job: null, criteria: [], criteriaFilter: '' }

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }))
vi.mock('@/lib/suspiciousActivity', () => ({ logAndCheckActivity: () => Promise.resolve({ blocked: false }) }))
vi.mock('@/lib/supabase', () => {
  const builder = (table: string) => {
    const b: Record<string, unknown> = {}
    const result = () => {
      if (table === 'jobs') return { data: state.job, error: null }
      if (table === 'screening_criteria') return { data: state.criteria, error: null }
      return { data: [], error: null }
    }
    for (const m of ['select', 'eq', 'order', 'in']) b[m] = () => b
    b.or = (f: string) => { if (table === 'screening_criteria') state.criteriaFilter = f; return b }
    b.maybeSingle = () => Promise.resolve(result())
    b.then = (res: (v: unknown) => unknown) => Promise.resolve(result()).then(res)
    return b
  }
  return { supabase: { from: (t: string) => builder(t) } }
})

import ScreeningSubmit from './ScreeningSubmit'

const open = () => render(
  <MemoryRouter initialEntries={['/job-seeker/screening/job-1']}>
    <Routes><Route path="/job-seeker/screening/:jobId" element={<ScreeningSubmit />} /></Routes>
  </MemoryRouter>,
)

const q = (id: string, name: string, category: string, job_id: string | null, created_at: string) => ({ id, name, category, job_id, created_at, description: null, weight: 1 })

describe('ScreeningSubmit', () => {
  beforeEach(() => { state.job = null; state.criteria = []; state.criteriaFilter = '' })

  it('says the job was not found, and shows no questions, when the job does not exist', async () => {
    state.criteria = [q('a', 'Experience', 'min_experience_years', null, '2026-09-01T00:00:00Z')]
    open()
    expect(await screen.findByRole('heading', { name: 'Job not found' })).toBeTruthy()
    expect(screen.queryByPlaceholderText('Type your answer here...')).toBeNull()
    expect(screen.getByRole('link', { name: 'Browse jobs' }).getAttribute('href')).toBe('/job-seeker/browse-jobs')
  })

  it('asks each question once and labels its category in plain words', async () => {
    state.job = { title: 'Backend Engineer' }
    state.criteria = [
      q('a1', 'Experience', 'min_experience_years', null, '2026-09-01T00:00:00Z'),
      q('b1', 'Skills', 'required_skills', null, '2026-09-01T00:00:01Z'),
      q('a2', 'Experience', 'min_experience_years', null, '2026-09-02T00:00:00Z'),
      q('b2', 'Skills', 'required_skills', null, '2026-09-02T00:00:01Z'),
    ]
    open()
    expect(await screen.findByRole('heading', { name: /Screening: Backend Engineer/ })).toBeTruthy()
    expect(screen.getByText('Answer all 2 questions to complete the screening')).toBeTruthy()
    expect(screen.getAllByPlaceholderText('Type your answer here...')).toHaveLength(2)
    expect(screen.getByText('Minimum experience')).toBeTruthy()
    expect(screen.getByText('Required skills')).toBeTruthy()
    expect(screen.queryByText('min_experience_years')).toBeNull()
  })

  it('asks the database only for this job and the general questions', async () => {
    state.job = { title: 'Backend Engineer' }
    state.criteria = [q('a1', 'Experience', 'min_experience_years', null, '2026-09-01T00:00:00Z')]
    open()
    await screen.findByRole('heading', { name: /Screening: Backend Engineer/ })
    expect(state.criteriaFilter).toBe('job_id.eq.job-1,job_id.is.null')
  })
})
