import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { SignInToView } from '@/components/SignInToView'

describe('SignInToView', () => {
  it('tells a signed-out visitor to sign in instead of saying the page does not exist', () => {
    render(<MemoryRouter><SignInToView /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to view this profile' })).toBeTruthy()
    expect(screen.queryByText(/404|wrong turn|not found/i)).toBeNull()
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login')
  })

  it('offers a way back to the home page', () => {
    render(<MemoryRouter><SignInToView /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Back to home' }).getAttribute('href')).toBe('/')
  })
})
