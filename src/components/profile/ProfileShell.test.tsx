import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OwnerColumns, ProfileSection, SettingRow, tidyDescription, yearsLabel } from './ProfileShell'

describe('ProfileSection', () => {
  it('renders its title as a heading with the content', () => {
    render(<ProfileSection title="Skills"><p>React</p></ProfileSection>)
    expect(screen.getByRole('heading', { name: 'Skills' })).toBeInTheDocument()
  })
  it('renders nothing when marked empty, so blank boxes never show', () => {
    const { container } = render(<ProfileSection title="About" empty><p /></ProfileSection>)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('tidyDescription', () => {
  it('puts inline bullet points on their own lines', () => {
    expect(tidyDescription('• Led teams • Shipped releases')).toBe('• Led teams\n• Shipped releases')
  })
  it('leaves ordinary text alone', () => {
    expect(tidyDescription('Built the payments API.')).toBe('Built the payments API.')
  })
})

describe('yearsLabel', () => {
  it('hides zero or missing experience', () => {
    expect(yearsLabel(0)).toBeNull()
    expect(yearsLabel(undefined)).toBeNull()
  })
  it('uses singular and plural correctly', () => {
    expect(yearsLabel(1)).toBe('1 year experience')
    expect(yearsLabel(7)).toBe('7 years experience')
  })
})

describe('OwnerColumns', () => {
  it('renders the main column and a labelled side rail', () => {
    render(<OwnerColumns main={<p>Main</p>} rail={<p>Rail</p>} railLabel="Profile settings" />)
    expect(screen.getByText('Main')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Profile settings' })).toHaveTextContent('Rail')
  })
  it('lets a long side rail scroll with the page instead of being cut off', () => {
    render(<OwnerColumns main={<p>Main</p>} rail={<p>Rail</p>} railLabel="Links" stickyRail={false} />)
    const rail = screen.getByRole('complementary', { name: 'Links' })
    expect(rail.className).not.toMatch(/sticky|overflow-y-auto/)
  })
})

describe('SettingRow', () => {
  it('ties the switch label to its description', () => {
    render(<SettingRow id="open" title="Open for referrals" description="Job seekers can request you"><input type="checkbox" id="open" /></SettingRow>)
    expect(screen.getByText('Open for referrals').closest('label')).toHaveAttribute('for', 'open')
    expect(screen.getByText('Job seekers can request you')).toBeInTheDocument()
  })
})
