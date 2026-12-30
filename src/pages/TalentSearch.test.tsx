import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

const candidate = { id: 'c1', name: 'Asha Rao', role: 'Backend Engineer', exp: 4, location: 'Pune', source: 'Open to work', skills: ['Go', 'SQL'], slug: 'asha-rao', profileRole: 'job-seeker' }

vi.mock('@/context/AppContext', () => ({
  useApp: () => ({ candidates: [candidate], savedCandidates: [], toggleCandidate: vi.fn(), startConversation: vi.fn(), role: 'individual', viewingAs: 'individual', accountOrigin: 'professional', refreshCandidates: vi.fn(), student: null, professionals: [{ id: 'p1', skills: ['go'] }], loading: false }),
}))
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'p1' } }) }))
vi.mock('@/lib/v2/matching', () => ({
  findMatchesForProfessional: () => Promise.resolve([{ candidate_id: 'c1', match_score: 72, confidence: 'high', match_reasons: ['Shares Go'] }]),
}))

import TalentSearch from './TalentSearch'

describe('TalentSearch match display', () => {
  it('shows exact skill overlap and never a match percentage', async () => {
    render(<MemoryRouter><TalentSearch /></MemoryRouter>)
    const card = (await screen.findByRole('heading', { name: 'Asha Rao' })).closest('article') as HTMLElement
    await waitFor(() => expect(within(card).getByText('Shares Go')).toBeTruthy())
    expect(within(card).queryByText(/%/)).toBeNull()
    expect(screen.queryByText(/% ?\+? ?match/)).toBeNull()
  })
})
