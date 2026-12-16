import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, waitFor, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

type Result = { data: Record<string, unknown> | null; error: unknown }

const mocks = vi.hoisted(() => ({
  recruiterResults: [] as Result[],
  recruiterReads: 0,
  importProps: [] as Record<string, unknown>[],
}))

vi.mock('@/lib/supabase', () => {
  const chain = (table: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      single: () => Promise.resolve({ data: null, error: null }),
      maybeSingle: () => {
        if (table !== 'profiles_recruiter') return Promise.resolve({ data: { linkedin: '' }, error: null })
        const i = mocks.recruiterReads++
        return Promise.resolve(mocks.recruiterResults[Math.min(i, mocks.recruiterResults.length - 1)])
      },
    }
    return q
  }
  return { supabase: { from: (table: string) => chain(table) } }
})

vi.mock('@/context/AppContext', () => ({
  useApp: () => ({ jobs: [], candidates: [], activity: [], loading: false, updateRecruiter: vi.fn() }),
}))
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'r1', email: 'r@example.com' } }) }))
vi.mock('@/hooks/useProfileDraft', () => ({
  useProfileDraft: () => ({ loadDraft: async () => null, markSaved: vi.fn(), clearDraft: vi.fn() }),
  draftDiffers: () => false,
}))
vi.mock('@/components/ProgressiveChips', () => ({ ProgressiveChips: () => null }))
vi.mock('@/components/ProfileImportButton', () => ({
  ProfileImportButton: (props: Record<string, unknown>) => {
    mocks.importProps.push(props)
    return null
  },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import RecruiterProfile from '@/pages/RecruiterProfile'

const lastProps = () => mocks.importProps[mocks.importProps.length - 1]

function renderPage() {
  return render(
    <MemoryRouter>
      <RecruiterProfile />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  mocks.recruiterReads = 0
  mocks.importProps = []
  mocks.recruiterResults = [{ data: { company_name: 'Acme', job_title: 'Talent Lead' }, error: null }]
})

describe('RecruiterProfile import button', () => {
  it('stays disabled until the recruiter row is read, then passes the current values', async () => {
    renderPage()
    expect(mocks.importProps[0]).toMatchObject({ role: 'recruiter', loaded: false })
    await waitFor(() => expect(lastProps().loaded).toBe(true))
    expect(lastProps().recruiterExisting).toEqual({ company: 'Acme', jobTitle: 'Talent Lead' })
  })

  it('stays disabled when the recruiter row cannot be read', async () => {
    mocks.recruiterResults = [{ data: null, error: { message: 'boom' } }]
    renderPage()
    await waitFor(() => expect(mocks.recruiterReads).toBe(1))
    await act(async () => {})
    expect(lastProps().loaded).toBe(false)
  })

  it('re-reads the recruiter row after an import is saved', async () => {
    mocks.recruiterResults = [
      { data: { company_name: 'Acme', job_title: 'Talent Lead' }, error: null },
      { data: { company_name: 'Globex', job_title: 'Head of Hiring' }, error: null },
    ]
    renderPage()
    await waitFor(() => expect(lastProps().loaded).toBe(true))
    await act(async () => {
      ;(lastProps().onSaved as () => void)()
    })
    await waitFor(() => expect(lastProps().recruiterExisting).toEqual({ company: 'Globex', jobTitle: 'Head of Hiring' }))
    expect(mocks.recruiterReads).toBe(2)
  })
})
