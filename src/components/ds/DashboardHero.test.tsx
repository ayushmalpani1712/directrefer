import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { Send } from 'lucide-react'
import { DashboardHero } from './DashboardHero'

describe('DashboardHero', () => {
  it('renders the page heading, actions and each stat', () => {
    render(
      <MemoryRouter>
        <DashboardHero
          title="Good morning, Asha"
          description="2 requests waiting."
          actions={<button type="button">Find professionals</button>}
          stats={[
            { label: 'Requests sent', value: 4, icon: Send, href: '/job-seeker/referrals' },
            { label: 'Acceptance rate', value: '75%', hint: 'Of answered requests' },
          ]}
        />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Good morning, Asha' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Find professionals' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Requests sent\s*4/ })).toHaveAttribute('href', '/job-seeker/referrals')
    expect(screen.getByText('75%')).toBeInTheDocument()
    expect(screen.getByText('Of answered requests')).toBeInTheDocument()
  })

  it('shows placeholders instead of numbers while loading', () => {
    render(
      <MemoryRouter>
        <DashboardHero title="Hi" stats={[{ label: 'Open jobs', value: 3 }]} loading />
      </MemoryRouter>,
    )
    expect(screen.queryByText('3')).not.toBeInTheDocument()
    expect(screen.getByText('Open jobs')).toBeInTheDocument()
  })
})
