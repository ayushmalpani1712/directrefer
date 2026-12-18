import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Button } from './button'

describe('ui Button loading state', () => {
  it('is disabled and marked busy while loading', () => {
    const onClick = vi.fn()
    render(<Button loading onClick={onClick}>Save</Button>)
    const b = screen.getByRole('button', { name: 'Save' })
    expect(b).toBeDisabled()
    expect(b).toHaveAttribute('aria-busy', 'true')
    fireEvent.click(b)
    expect(onClick).not.toHaveBeenCalled()
  })
  it('shows one spinner in place of the button icon while loading', () => {
    render(<Button loading><svg data-testid="own" />Save</Button>)
    const b = screen.getByRole('button', { name: 'Save' })
    expect(b.querySelectorAll('svg.animate-spin')).toHaveLength(1)
    expect(b.className).toContain('[&>svg:not(.animate-spin)]:hidden')
  })
  it('is unchanged when not loading', () => {
    render(<Button>Save</Button>)
    const b = screen.getByRole('button', { name: 'Save' })
    expect(b).not.toBeDisabled()
    expect(b).not.toHaveAttribute('aria-busy')
    expect(b.querySelector('svg')).toBeNull()
  })
})
