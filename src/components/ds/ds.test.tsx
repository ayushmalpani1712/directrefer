import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ErrorState, StatusBadge, Timeline, EmptyState, PageHeader, StatTile } from '@/components/ds'

describe('ErrorState', () => {
  it('calls onRetry when the retry button is pressed', async () => {
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} />)
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

describe('Timeline', () => {
  it('marks only the current step with aria-current="step"', () => {
    render(
      <Timeline
        steps={[
          { key: 'a', label: 'Requested', state: 'done', at: 'Dec 1' },
          { key: 'b', label: 'Under review', state: 'current' },
          { key: 'c', label: 'Accepted', state: 'upcoming' },
        ]}
      />,
    )
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[1]).toHaveAttribute('aria-current', 'step')
    expect(items[0]).not.toHaveAttribute('aria-current')
    expect(items[2]).not.toHaveAttribute('aria-current')
  })
})

describe('StatusBadge', () => {
  it('renders a human label for a referral status', () => {
    render(<StatusBadge status="referral_submitted" />)
    expect(screen.getByText('Referral submitted')).toBeInTheDocument()
  })

  it('renders a human label for an application status', () => {
    render(<StatusBadge status="shortlisted" />)
    expect(screen.getByText('Shortlisted')).toBeInTheDocument()
  })
})

describe('EmptyState', () => {
  it('shows title, description and action', () => {
    render(<EmptyState title="No referrals yet" description="Ask a professional." action={<button>Find professionals</button>} />)
    expect(screen.getByRole('heading', { name: 'No referrals yet' })).toBeInTheDocument()
    expect(screen.getByText('Ask a professional.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Find professionals' })).toBeInTheDocument()
  })
  it('shows a custom illustration in place of the icon', () => {
    render(<EmptyState title="No jobs" illustration={<svg data-testid="art" />} />)
    expect(screen.getByTestId('art')).toBeInTheDocument()
  })
  it('can drop the dashed border for inline use', () => {
    const { container } = render(<EmptyState title="Nothing" bordered={false} />)
    expect(container.firstElementChild?.className).not.toContain('border-dashed')
  })
})

describe('PageHeader', () => {
  it('renders a single h1 with the title and the actions', () => {
    render(<PageHeader title="My referrals" description="Track every request" actions={<button>New request</button>} />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My referrals')
    expect(screen.getByRole('button', { name: 'New request' })).toBeInTheDocument()
  })
})

describe('StatTile', () => {
  it('shows label and value', () => {
    render(<StatTile label="Accepted" value={4} />)
    expect(screen.getByText('Accepted')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
  })
  it('shows a rise or fall against the previous period when given one', () => {
    const { rerender } = render(<StatTile label="Applications" value={10} delta={12} />)
    expect(screen.getByText('12%')).toHaveAccessibleName('Up 12%')
    rerender(<StatTile label="Applications" value={10} delta={-5} />)
    expect(screen.getByText('5%')).toHaveAccessibleName('Down 5%')
  })
  it('shows no change chip without a delta', () => {
    render(<StatTile label="Applications" value={10} />)
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument()
  })
})
