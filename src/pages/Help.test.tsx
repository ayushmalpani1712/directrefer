import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: null, loading: false }) }))

import Help from './Help'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><Help /></MemoryRouter>)

describe('Help back control', () => {
  it('shows its own Back on the public help page', () => {
    renderAt('/help')
    expect(screen.getByRole('button', { name: 'Back' }).className).not.toContain('hidden')
  })
  it('leaves Back to the app header on small screens inside the app', () => {
    renderAt('/app/help')
    const back = screen.getByRole('button', { name: 'Back' })
    expect(back.className).toContain('hidden')
    expect(back.className).toContain('lg:inline-flex')
  })
})
