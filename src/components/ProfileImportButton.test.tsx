import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { ProfileKind, Role } from '@/data/constants'

const mocks = vi.hoisted(() => ({
  onboarding: { role: 'individual', realRole: 'individual', kind: 'student', loaded: true, data: {} } as {
    role: Role
    realRole: Role
    kind: ProfileKind
    loaded: boolean
    data: Record<string, unknown>
  },
  smartFillProps: [] as Record<string, unknown>[],
}))

vi.mock('@/hooks/useOnboardingData', () => ({ useOnboardingData: () => mocks.onboarding }))
vi.mock('@/components/SmartFill', () => ({
  SmartFill: (props: Record<string, unknown>) => {
    mocks.smartFillProps.push(props)
    return props.open ? <div data-testid="smartfill" /> : null
  },
}))

import { ProfileImportButton } from '@/components/ProfileImportButton'

const LABEL = 'Import from resume or LinkedIn'

beforeEach(() => {
  mocks.onboarding = { role: 'individual', realRole: 'individual', kind: 'student', loaded: true, data: {} }
  mocks.smartFillProps = []
})

describe('ProfileImportButton', () => {
  it.each(['student', 'professional', 'recruiter'] as const)('opens SmartFill for the %s who owns the profile', (role) => {
    const account = role === 'recruiter' ? 'recruiter' : 'individual'
    mocks.onboarding = { role: account, realRole: account, kind: role, loaded: true, data: {} }
    render(<ProfileImportButton role={role} loaded />)
    fireEvent.click(screen.getByRole('button', { name: LABEL }))
    expect(screen.getByTestId('smartfill')).toBeInTheDocument()
  })

  it('is disabled and never mounts SmartFill while the page data is loading', () => {
    render(<ProfileImportButton role="student" loaded={false} />)
    const btn = screen.getByRole('button', { name: LABEL })
    expect(btn).toBeDisabled()
    fireEvent.click(btn)
    expect(screen.queryByTestId('smartfill')).not.toBeInTheDocument()
    expect(mocks.smartFillProps).toHaveLength(0)
  })

  it('is disabled while the signed-in profile is still loading', () => {
    mocks.onboarding = { ...mocks.onboarding, loaded: false }
    render(<ProfileImportButton role="student" loaded />)
    expect(screen.getByRole('button', { name: LABEL })).toBeDisabled()
    expect(mocks.smartFillProps).toHaveLength(0)
  })

  it('is hidden for an admin viewing as another role', () => {
    mocks.onboarding = { role: 'individual', realRole: 'admin', kind: 'student', loaded: true, data: {} }
    render(<ProfileImportButton role="student" loaded />)
    expect(screen.queryByRole('button', { name: LABEL })).not.toBeInTheDocument()
  })

  it('is hidden when the signed-in role does not own this kind of profile', () => {
    mocks.onboarding = { role: 'individual', realRole: 'individual', kind: 'student', loaded: true, data: {} }
    render(<ProfileImportButton role="recruiter" loaded />)
    expect(screen.queryByRole('button', { name: LABEL })).not.toBeInTheDocument()
  })

  it('passes recruiter values and onSaved through to SmartFill', () => {
    mocks.onboarding = { role: 'recruiter', realRole: 'recruiter', kind: 'recruiter', loaded: true, data: {} }
    const onSaved = vi.fn()
    const existing = { company: 'Acme', jobTitle: 'Talent Lead' }
    render(<ProfileImportButton role="recruiter" loaded recruiterExisting={existing} onSaved={onSaved} />)
    fireEvent.click(screen.getByRole('button', { name: LABEL }))
    const last = mocks.smartFillProps[mocks.smartFillProps.length - 1]
    expect(last.recruiterExisting).toEqual(existing)
    expect(last.onSaved).toBe(onSaved)
  })

  it('has a phone-sized touch target', () => {
    render(<ProfileImportButton role="student" loaded />)
    expect(screen.getByRole('button', { name: LABEL }).className).toMatch(/\btap-target\b/)
  })
})
