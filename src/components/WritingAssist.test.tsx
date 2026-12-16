import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WritingAssist } from './WritingAssist'

describe('WritingAssist', () => {
  it('moves focus to Use after choosing an action and applies the result', async () => {
    const onApply = vi.fn()
    const user = userEvent.setup()
    render(<WritingAssist value="i  worked on the the payments app" onApply={onApply} />)
    await user.click(screen.getByRole('button', { name: 'Improve writing' }))
    await user.click(screen.getByRole('button', { name: 'Fix grammar' }))
    const use = screen.getByRole('button', { name: 'Use' })
    await waitFor(() => expect(use).toHaveFocus())
    await user.click(use)
    expect(onApply).toHaveBeenCalledWith('I worked on the payments app.')
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    render(<WritingAssist value="hello there" onApply={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: 'Improve writing' })
    await user.click(trigger)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(screen.queryByRole('group', { name: 'Writing suggestions' })).toBeNull()
  })
})
