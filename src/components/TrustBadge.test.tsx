import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TrustBadge } from '@/components/TrustBadge'
import { getTierLabel } from '@/lib/v2/trust-score'

describe('TrustBadge', () => {
  it('shows the score as a trust score, never as verified or unverified', () => {
    const { container, rerender } = render(<TrustBadge tier="unverified" score={49} showScore />)
    expect(container.textContent).toBe('Trust score 49')
    rerender(<TrustBadge tier="verified" score={91} showScore />)
    expect(container.textContent).toBe('Trust score 91')
    rerender(<TrustBadge tier="provisional" score={60} showScore />)
    expect(container.textContent).toBe('Trust score 60')
  })

  it('keeps the plain Verified mark where no score is shown', () => {
    render(<TrustBadge tier="verified" />)
    expect(screen.getByText('Verified')).toBeInTheDocument()
  })
})

describe('getTierLabel', () => {
  it('describes the score level without the word verified', () => {
    expect(getTierLabel('verified')).toBe('High')
    expect(getTierLabel('provisional')).toBe('Building')
    expect(getTierLabel('unverified')).toBe('New')
  })
})
