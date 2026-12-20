import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ListingNotice } from '@/components/profile/ListingNotice'

const show = (props: Partial<Parameters<typeof ListingNotice>[0]>) =>
  render(<MemoryRouter><ListingNotice company="" designation="" ready {...props} /></MemoryRouter>)

describe('ListingNotice', () => {
  it('tells a professional with no company or job title that they are not listed', () => {
    show({ company: 'Acme', designation: '' })
    expect(screen.getByRole('status')).toHaveTextContent('Job seekers cannot find you yet.')
  })
  it('stays away once both are filled, and while the profile is still loading', () => {
    const { unmount } = show({ company: 'Acme', designation: 'Engineer' })
    expect(screen.queryByRole('status')).toBeNull()
    unmount()
    show({ ready: false })
    expect(screen.queryByRole('status')).toBeNull()
  })
  it('links to the profile from the dashboard', () => {
    show({ linkToProfile: true })
    expect(screen.getByRole('link', { name: 'Add them on your profile' })).toHaveAttribute('href', '/professional/profile')
  })
})
