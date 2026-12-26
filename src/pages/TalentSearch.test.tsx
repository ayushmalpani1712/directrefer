import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

const candidate = { id: 'c1', name: 'Asha Rao', role: 'Backend Engineer', exp: 4, location: 'Pune', source: 'Open to work', skills: ['Go'], slug: 'asha-rao', profileRole: 'job-seeker' }

vi.mock('@/context/AppContext', () => ({
  useApp: () => ({ candidates: [candidate], savedCandidates: [], toggleCandidate: vi.fn(), startConversation: vi.fn(), role: 'individual', viewingAs: 'individual', accountOrigin: 'professional', refreshCandidates: vi.fn(), student: null, professionals: [], loading: false }),
}))
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'p1' } }) }))
vi.mock('@/lib/v2/matching', () => ({
  findMatchesForProfessional: () => Promise.resolve([{ candidate_id: 'c1', match_score: 72, confidence: 'high', match_reasons: ['Shares Go'] }]),
}))

import TalentSearch from './TalentSearch'

describe('TalentSearch match display', () => {
  it('shows the match as the same pill Find professionals uses, inside the row', async () => {
    render(<MemoryRouter><TalentSearch /></MemoryRouter>)
    const card = (await screen.findByRole('heading', { name: 'Asha Rao' })).closest('article') as HTMLElement
    await waitFor(() => expect(within(card).getByText('72%')).toBeTruthy())
    const pill = within(card).getByText('72%').parentElement as HTMLElement
    expect(pill.className).toContain('rounded-full')
    expect(pill.textContent).toContain('(high)')
    expect(card.contains(pill)).toBe(true)
    expect(within(card).queryByText(/72% match/)).toBeNull()
  })
})
