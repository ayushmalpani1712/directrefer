import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { JobLink } from '@/components/JobLink'

describe('JobLink', () => {
  it('links to the job posting in a new tab and names the site it goes to', () => {
    render(<JobLink url="https://www.careers.example.com/jobs/1" />)
    const link = screen.getByRole('link', { name: /Job posting.*careers\.example\.com/ })
    expect(link.getAttribute('href')).toBe('https://www.careers.example.com/jobs/1')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer nofollow')
  })

  it('shows nothing when there is no link', () => {
    const { container } = render(<JobLink url={undefined} />)
    expect(container.innerHTML).toBe('')
  })

  it('shows nothing for a stored value that is not a web link', () => {
    const { container } = render(<JobLink url="javascript:alert(1)" />)
    expect(container.innerHTML).toBe('')
  })
})
