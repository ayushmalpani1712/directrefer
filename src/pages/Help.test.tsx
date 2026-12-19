import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import Help from './Help'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><Help /></MemoryRouter>)

describe('Help back control', () => {
  it('shows its own Back on the public help page', () => {
    renderAt('/help')
    expect(screen.getByRole('button', { name: 'Back' }).className).not.toContain('hidden')
  })
  it('leaves Back to the app header on small screens inside the app', () => {
    renderAt('/job-seeker/help')
    const back = screen.getByRole('button', { name: 'Back' })
    expect(back.className).toContain('hidden')
    expect(back.className).toContain('md:inline-flex')
  })
})
