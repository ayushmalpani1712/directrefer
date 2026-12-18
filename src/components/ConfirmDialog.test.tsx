import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ConfirmDialog } from './ConfirmDialog'

describe('ConfirmDialog', () => {
  it('runs the action when confirmed', () => {
    const onConfirm = vi.fn()
    render(<ConfirmDialog open onOpenChange={() => {}} title="Decline Asha?" description="The candidate is told." confirmLabel="Decline" onConfirm={onConfirm} />)
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
  it('cannot be confirmed or cancelled twice while the request is running', () => {
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    render(<ConfirmDialog open onOpenChange={onOpenChange} title="Save?" description="Saving the account." confirmLabel="Saving..." pending onConfirm={onConfirm} />)
    expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    fireEvent.keyDown(document.activeElement || document.body, { key: 'Escape' })
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
