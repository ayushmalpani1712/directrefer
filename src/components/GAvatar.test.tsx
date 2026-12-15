import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { GAvatar } from '@/components/ui-kit'

describe('GAvatar', () => {
  it('uses a colour it is given', () => {
    render(<GAvatar name="Ria Sen" color="#4F46E5" />)
    expect(screen.getByText('RS').style.backgroundColor).not.toBe('')
  })

  it('falls back to its own colour when given a CSS class name instead of a colour', () => {
    render(<GAvatar name="Ria Sen" userId="u1" color="from-[var(--logo)] to-[var(--logo-fallback)]" />)
    expect(screen.getByText('RS').style.backgroundColor).not.toBe('')
  })
})
