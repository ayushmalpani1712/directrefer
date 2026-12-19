import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ConsentScreen } from './ConsentScreen'

const setup = (onAccept = vi.fn().mockResolvedValue(true), onSignOut = vi.fn()) => {
  render(<MemoryRouter><ConsentScreen onAccept={onAccept} onSignOut={onSignOut} /></MemoryRouter>)
  return { onAccept, onSignOut }
}

describe('ConsentScreen', () => {
  it('links to the Terms and the Privacy Policy', () => {
    setup()
    expect(screen.getByRole('link', { name: 'Terms' }).getAttribute('href')).toBe('/terms')
    expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toBe('/privacy')
  })

  it('keeps Continue off until the box is ticked', () => {
    const { onAccept } = setup()
    const go = screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement
    expect(go.disabled).toBe(true)
    fireEvent.click(go)
    expect(onAccept).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(go.disabled).toBe(false)
  })

  it('records acceptance once when Continue is pressed', async () => {
    const { onAccept } = setup()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(onAccept).toHaveBeenCalledTimes(1))
  })

  it('says so when saving fails and lets the person try again', async () => {
    const { onAccept } = setup(vi.fn().mockResolvedValue(false))
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('could not save'))
    expect(onAccept).toHaveBeenCalledTimes(1)
    expect((screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('offers a way out', () => {
    const { onSignOut } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(onSignOut).toHaveBeenCalledTimes(1)
  })
})
