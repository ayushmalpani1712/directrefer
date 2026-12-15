import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ProfileSection, tidyDescription, yearsLabel } from './ProfileShell'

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
