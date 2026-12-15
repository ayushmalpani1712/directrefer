import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { OnboardingChecklist } from './OnboardingChecklist'

const data = { name: 'Asha', headline: 'SDE', skills: ['React'], experienceCount: 1, hasResume: true, requestCount: 0 }

describe('OnboardingChecklist compact', () => {
  beforeEach(() => localStorage.clear())

  it('shows progress as a ring and lists only the steps left', () => {
    render(<MemoryRouter><OnboardingChecklist role="student" data={data} compact /></MemoryRouter>)
    const ring = screen.getByRole('progressbar', { name: 'Setup progress' })
    expect(ring.querySelector('svg')).not.toBeNull()
    expect(screen.queryByText('Add a headline')).not.toBeInTheDocument()
    expect(screen.getByText('Add at least 3 skills')).toBeInTheDocument()
    expect(screen.getByText('Send your first request')).toBeInTheDocument()
  })

  it('keeps the full list by default', () => {
    render(<MemoryRouter><OnboardingChecklist role="student" data={data} /></MemoryRouter>)
    expect(screen.getByText('Add a headline')).toBeInTheDocument()
  })
})
