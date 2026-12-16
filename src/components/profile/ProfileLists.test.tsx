import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { CertificationList, LanguageTags } from '@/components/profile/ProfileLists'

describe('CertificationList', () => {
  it('shows each certification as its own row with issuer and status', () => {
    render(<CertificationList items={['NISM Series V-A: Mutual Fund Distributors (Cleared)', 'Six Sigma Green Belt']} />)
    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('NISM Series V-A: Mutual Fund Distributors')).toBeInTheDocument()
    expect(within(rows[0]).getByText('NISM')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Cleared')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Six Sigma Green Belt')).toBeInTheDocument()
  })

  it('splits an older saved entry that clubbed several certifications together', () => {
    render(<CertificationList items={['NISM Series V-A (Cleared) | NISM Series VIII (In Progress)']} />)
    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(within(rows[1]).getByText('In progress')).toBeInTheDocument()
  })
})

describe('LanguageTags', () => {
  it('shows language and proficiency tags', () => {
    render(<LanguageTags items={['English — Professional', 'Hindi (Native or Bilingual)', 'Tamil']} />)
    const tags = screen.getAllByRole('listitem')
    expect(tags.map((t) => t.textContent)).toEqual(['English — Professional', 'Hindi — Native', 'Tamil'])
  })

  it('shows the empty text when there are none', () => {
    render(<LanguageTags items={[]} empty={<span>Not set</span>} />)
    expect(screen.getByText('Not set')).toBeInTheDocument()
  })
})
