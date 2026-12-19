import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { VideoPlayer } from './VideoPlayer'

const notes = [{ id: 'n1', timestamp: 65, text: 'Good answer', createdBy: 'u1', createdAt: '2026-01-01' }]

describe('VideoPlayer control names', () => {
  it('names every playback control', () => {
    render(<VideoPlayer src="about:blank" />)
    for (const name of ['Play', 'Back 10 seconds', 'Forward 10 seconds', 'Mute', 'Playback speed 1x', 'Full screen']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
  })

  it('leaves no button without a name', () => {
    render(<VideoPlayer src="about:blank" notes={notes as never} onNoteAdd={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Notes' }))
    const unnamed = screen.getAllByRole('button').filter((b) => !(b.getAttribute('aria-label') || b.textContent || '').trim())
    expect(unnamed).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Close notes' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Go to note at 1:05' })).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Note' })).toBeTruthy()
  })
})
