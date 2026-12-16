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

function renderHeader(bannerTheme: string | null) {
  const noop = vi.fn()
  return render(
    <ProfileHeader
      student={student} userId="u1" editing={false}
      editName="" editHeadline="" editLocation="" editLinkedin="" editGithub=""
      setEditName={noop} setEditHeadline={noop} setEditLocation={noop} setEditLinkedin={noop} setEditGithub={noop}
      handleSaveProfile={noop} handleCancelEdit={noop}
      openToWork onToggleOpenToWork={noop}
      bannerTheme={bannerTheme} onBannerThemeChange={noop} onResumeDownload={noop}
    />,
  )
}

describe('ProfileHeader', () => {
  it('has no Edit profile button but keeps Edit banner, Share and Download', () => {
    renderHeader(null)
    expect(screen.queryByRole('button', { name: /edit profile/i })).toBeNull()
    expect(screen.getByRole('button', { name: /edit banner/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy public profile link' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download resume' })).toBeInTheDocument()
  })

  it('paints the avatar in exactly the banner colour, purple by default, with light initials', () => {
    const { container } = renderHeader(null)
    const banner = container.querySelector('section > div') as HTMLElement
    const avatar = screen.getByText('AL')
    expect(banner.style.backgroundColor).toBe('rgb(67, 56, 202)')
    expect(avatar.style.backgroundColor).toBe(banner.style.backgroundColor)
    expect(avatar.style.color).toBe('rgb(242, 242, 245)')
  })

  it('keeps them matched when another banner colour is picked', () => {
    const { container } = renderHeader('teal')
    const banner = container.querySelector('section > div') as HTMLElement
    expect(screen.getByText('AL').style.backgroundColor).toBe(banner.style.backgroundColor)
  })
})
