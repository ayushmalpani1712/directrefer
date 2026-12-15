import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SkillChips, ExpandableText } from '@/components/ds'

const SKILLS = ['React', 'TypeScript', 'Node.js', 'SQL', 'AWS', 'Docker']

describe('SkillChips', () => {
  it('shows at most the given number of skills and a count of the rest', () => {
    render(<SkillChips skills={SKILLS} max={4} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    expect(screen.getByText('+2 more')).toBeInTheDocument()
    expect(screen.queryByText('AWS')).not.toBeInTheDocument()
  })

  it('names the hidden skills for hover and screen readers', () => {
    render(<SkillChips skills={SKILLS} max={4} />)
    expect(screen.getByText('+2 more')).toHaveAttribute('title', 'AWS, Docker')
  })

  it('shows everything when there are no more than the limit', () => {
    render(<SkillChips skills={['React', 'SQL']} max={4} />)
    expect(screen.queryByText(/more$/)).not.toBeInTheDocument()
  })

  it('can expand to show every skill when expandable', async () => {
    render(<SkillChips skills={SKILLS} max={4} expandable />)
    await userEvent.click(screen.getByRole('button', { name: 'Show 2 more skills' }))
    expect(screen.getByText('Docker')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show fewer skills' })).toBeInTheDocument()
  })

  it('splits a comma-joined skill entry before counting', () => {
    render(<SkillChips skills={['React, SQL, Go']} max={4} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('renders nothing when there are no skills', () => {
    const { container } = render(<SkillChips skills={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('ExpandableText', () => {
  it('offers Show more for long text and reveals it all', async () => {
    const long = 'word '.repeat(120).trim()
    render(<ExpandableText text={long} />)
    const button = screen.getByRole('button', { name: 'Show more' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(button)
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows short text without a toggle', () => {
    render(<ExpandableText text="Backend engineer in Pune." />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
