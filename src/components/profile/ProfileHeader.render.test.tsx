import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { StudentProfile } from '@/context/AppContext'
import { ProfileHeader } from '@/components/profile/ProfileHeader'
import { getProfileTheme } from '@/lib/utils'

function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const student = {
  name: 'Ada Lovelace', headline: 'Analyst', location: 'Pune', email: '', openToWork: true, profileCompletion: 0,
  verified: false, gradient: '#7C3AED', skills: [], preferredRoles: [], preferredCompanies: [], expectedSalary: '',
  careerInterests: [], languages: [], experience: [], education: [], projects: [], certifications: [], achievements: [],
  links: { linkedin: '', github: '', website: '' },
} as StudentProfile

function renderHeader(bannerTheme: string | null) {
  const noop = vi.fn()
  return render(
    <ProfileHeader
      student={student} userId="u1" editing={false}
      editName="" editHeadline="" editLocation="" editLinkedin="" editGithub=""
      setEditName={noop} setEditHeadline={noop} setEditLocation={noop} setEditLinkedin={noop} setEditGithub={noop}
      handleSaveProfile={noop} handleCancelEdit={noop}
      openToWork onToggleOpenToWork={noop}
      bannerTheme={bannerTheme} onResumeDownload={noop}
    />,
  )
}

describe('ProfileHeader', () => {
  it('has no Edit profile or Edit banner button but keeps Share and Download', () => {
    renderHeader(null)
    expect(screen.queryByRole('button', { name: /edit profile/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /edit banner/i })).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy public profile link' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download resume' })).toBeInTheDocument()
  })

  it('shows no colour banner and gives the avatar a quiet tint when no colour was picked', () => {
    const { container } = renderHeader(null)
    expect(container.querySelector('[style*="background-color: rgb(67, 56, 202)"]')).toBeNull()
    expect(screen.getByText('AL').style.backgroundColor).not.toBe('rgb(67, 56, 202)')
  })

  it('paints the avatar in the picked profile colour', () => {
    renderHeader('teal')
    expect(screen.getByText('AL').style.backgroundColor).toBe(hexToRgb(getProfileTheme('teal').color))
  })
})
