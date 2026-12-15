import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReferralProgress, progressStep } from './ReferralProgress'

describe('progressStep', () => {
  it('numbers stages from 1 to 6', () => {
    expect(progressStep('requested')).toBe(1)
    expect(progressStep('referral_submitted')).toBe(4)
    expect(progressStep('closed')).toBe(6)
  })

  it('treats an unknown stage as the first one', () => {
    expect(progressStep('mystery')).toBe(1)
  })
})

describe('ReferralProgress', () => {
  it('shows the step count and the current stage name', () => {
    render(<ReferralProgress stage="accepted" />)
    expect(screen.getByText('3 of 6')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Your referral status' }).getAttribute('aria-valuenow')).toBe('3')
    expect(screen.getByText('Accepted')).toBeTruthy()
  })
})
