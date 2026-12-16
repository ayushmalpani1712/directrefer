import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { Role } from '@/data/constants'

const mocks = vi.hoisted(() => ({
  onboarding: { role: 'student', realRole: 'student', loaded: true, data: {} } as {
    role: Role
    realRole: Role
    loaded: boolean
    data: Record<string, unknown>
  },
}))

vi.mock('@/hooks/useOnboardingData', () => ({ useOnboardingData: () => mocks.onboarding }))
vi.mock('@/components/SmartFill', () => ({
  SmartFill: (props: { open: boolean }) => (props.open ? <div data-testid="smartfill" /> : null),
}))

import { OnboardingChecklist } from '@/components/OnboardingChecklist'

const LABEL = 'Fill from resume or LinkedIn'

function renderAs(role: Role) {
  return render(
    <MemoryRouter>
      <OnboardingChecklist role={role} data={{ name: 'Ada' }} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  mocks.onboarding = { role: 'student', realRole: 'student', loaded: true, data: {} }
})

describe('OnboardingChecklist fill button', () => {
  it('opens SmartFill for a job seeker once data has loaded', () => {
    renderAs('student')
    fireEvent.click(screen.getByRole('button', { name: LABEL }))
    expect(screen.getByTestId('smartfill')).toBeInTheDocument()
  })

  it('shows for professionals', () => {
    mocks.onboarding = { role: 'professional', realRole: 'professional', loaded: true, data: {} }
    renderAs('professional')
    expect(screen.getByRole('button', { name: LABEL })).toBeEnabled()
  })

  it('is disabled and cannot open SmartFill until data has loaded', () => {
    mocks.onboarding = { ...mocks.onboarding, loaded: false }
    renderAs('student')
    const btn = screen.getByRole('button', { name: LABEL })
    expect(btn).toBeDisabled()
    fireEvent.click(btn)
    expect(screen.queryByTestId('smartfill')).not.toBeInTheDocument()
  })

  it('is hidden for recruiters and for an admin viewing as a job seeker', () => {
    mocks.onboarding = { role: 'recruiter', realRole: 'recruiter', loaded: true, data: {} }
    const r = renderAs('recruiter')
    expect(screen.queryByRole('button', { name: LABEL })).not.toBeInTheDocument()
    r.unmount()
    mocks.onboarding = { role: 'student', realRole: 'admin', loaded: true, data: {} }
    renderAs('student')
    expect(screen.queryByRole('button', { name: LABEL })).not.toBeInTheDocument()
  })
})
