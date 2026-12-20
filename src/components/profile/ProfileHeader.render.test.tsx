import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { StudentProfile } from '@/context/AppContext'
import { ProfileHeader } from '@/components/profile/ProfileHeader'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const student = {
  name: 'Ada Lovelace', headline: 'Analyst', location: 'Pune', email: '', openToWork: true, profileCompletion: 0,
  verified: false, gradient: '#7C3AED', skills: [], preferredRoles: [], preferredCompanies: [], expectedSalary: '',
  careerInterests: [], languages: [], experience: [], education: [], projects: [], certifications: [], achievements: [],
  links: { linkedin: '', github: '', website: '' },
} as StudentProfile

function renderHeader() {
  const noop = vi.fn()
  return render(
    <ProfileHeader
      student={student} userId="u1" editing={false}
      editName="" editHeadline="" editLocation="" editLinkedin="" editGithub=""
      setEditName={noop} setEditHeadline={noop} setEditLocation={noop} setEditLinkedin={noop} setEditGithub={noop}
      handleSaveProfile={noop} handleCancelEdit={noop}
      openToWork onToggleOpenToWork={noop}
      onResumeDownload={noop}
    />,
  )
}

describe('ProfileHeader', () => {
  it('has no Edit profile or Edit banner button but keeps Share and Download', () => {
    renderHeader()
    expect(screen.queryByRole('button', { name: /edit profile/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /edit banner/i })).toBeNull()
    expect(screen.getByRole('button', { name: 'Share profile' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download resume' })).toBeInTheDocument()
  })

  it('shows no colour banner and gives the avatar a quiet tint when no colour was picked', () => {
    const { container } = renderHeader()
    expect(container.querySelector('[style*="background-color: rgb(67, 56, 202)"]')).toBeNull()
    expect(screen.getByText('AL').style.backgroundColor).not.toBe('rgb(67, 56, 202)')
  })

  it('shows the avatar in the same soft style as the lists, never a solid colour', () => {
    renderHeader()
    const avatar = screen.getByText('AL')
    expect(avatar.style.borderColor).not.toBe('transparent')
    expect(avatar.style.backgroundColor).not.toMatch(/^rgb\(/)
  })
})
