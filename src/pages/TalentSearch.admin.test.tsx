import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

const seeker = { id: 'c1', name: 'Asha Rao', role: 'Backend Engineer', exp: 4, location: 'Pune', source: 'Open to work', skills: ['Go'], slug: 'asha-rao', profileRole: 'job-seeker' }
const pro = { id: 'c2', name: 'Vikram Shah', role: 'Staff Engineer', exp: 9, location: 'Pune', source: 'Open to referrals', skills: ['Go'], slug: 'vikram-shah', profileRole: 'professional' }

vi.mock('@/context/AppContext', () => ({
  useApp: () => ({ candidates: [seeker, pro], savedCandidates: [], toggleCandidate: vi.fn(), startConversation: vi.fn(), role: 'admin', viewingAs: 'individual', accountOrigin: null, refreshCandidates: vi.fn(), student: null, professionals: [], loading: false }),
}))
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'a1' } }) }))
vi.mock('@/lib/v2/matching', () => ({ findMatchesForProfessional: () => Promise.resolve([]) }))

import TalentSearch from './TalentSearch'

describe('TalentSearch for an admin', () => {
  it('shows the professional view inside the professional workspace: job seekers only, no professionals toggle', async () => {
    render(<MemoryRouter initialEntries={['/app/talent']}><TalentSearch /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Find people to refer' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Asha Rao' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Vikram Shah' })).not.toBeInTheDocument()
    expect(screen.queryByText('Open to referrals')).not.toBeInTheDocument()
  })

  it('keeps the recruiter view inside the recruiter workspace', async () => {
    render(<MemoryRouter initialEntries={['/recruiter/talent']}><TalentSearch /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Find talent' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Vikram Shah' })).toBeInTheDocument()
  })
})
