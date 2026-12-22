import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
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
    render(<SettingRow id="open" title="Open to referrals" description="Job seekers can request you"><input type="checkbox" id="open" /></SettingRow>)
    expect(screen.getByText('Open to referrals').closest('label')).toHaveAttribute('for', 'open')
    expect(screen.getByText('Job seekers can request you')).toBeInTheDocument()
  })
})

describe('shared profile polish', () => {
  it('shows ALL CAPS facts, location and certifications in title case without changing the stored value', async () => {
    const { ProfileFacts, MetaItem } = await import('@/components/profile/ProfileShell')
    const { CertificationList } = await import('@/components/profile/ProfileLists')
    const raw = 'BULANDSHAHR, UTTAR PRADESH'
    const facts = [{ label: 'Location', value: raw }, { label: 'Looking for', value: 'FINANCE ANALYST' }]
    const certs = ['DIPLOMA IN FINANCIAL ACCOUNTING']
    const view = render(<div><ProfileFacts items={facts} /><MetaItem>{'NEW DELHI'}</MetaItem><CertificationList items={certs} /></div>)
    expect(view.container.textContent).toContain('Bulandshahr, Uttar Pradesh')
    expect(view.container.textContent).toContain('Finance Analyst')
    expect(view.container.textContent).toContain('New Delhi')
    expect(view.container.textContent).toContain('Diploma in Financial Accounting')
    expect(facts[0].value).toBe(raw)
    expect(certs[0]).toBe('DIPLOMA IN FINANCIAL ACCOUNTING')
  })

  it('caps a long skill list and opens it with one toggle', async () => {
    const { ProfileSkills, PROFILE_SKILL_CAP } = await import('@/components/profile/ProfileShell')
    const skills = Array.from({ length: PROFILE_SKILL_CAP + 5 }, (_, i) => `Skill ${i + 1}`)
    const view = render(<ProfileSkills skills={skills} />)
    expect(view.container.querySelectorAll('li[title]').length).toBe(PROFILE_SKILL_CAP)
    fireEvent.click(view.getByRole('button', { name: 'Show 5 more skills' }))
    expect(view.container.querySelectorAll('li[title]').length).toBe(PROFILE_SKILL_CAP + 5)
    fireEvent.click(view.getByRole('button', { name: 'Show fewer skills' }))
    expect(view.container.querySelectorAll('li[title]').length).toBe(PROFILE_SKILL_CAP)
  })

  it('keeps 12px between profile cards on every profile layout', async () => {
    const { ProfileColumns, OwnerColumns } = await import('@/components/profile/ProfileShell')
    const a = render(<ProfileColumns main={<p>m</p>} aside={<p>a</p>} />)
    expect(a.container.firstElementChild?.className).toContain('gap-3')
    expect(a.container.querySelector('aside')?.className).toContain('gap-3')
    const b = render(<OwnerColumns main={<p>m</p>} rail={<p>r</p>} railLabel="Side" />)
    expect(b.container.firstElementChild?.className).toContain('gap-3')
    expect(b.container.querySelector('aside')?.className).toContain('gap-3')
  })
})
