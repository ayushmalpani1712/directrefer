import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { GAvatar } from '@/components/ui-kit'

describe('GAvatar', () => {
  it('stays neutral even when a colour is given', () => {
    render(<GAvatar name="Ria Sen" color="#4F46E5" />)
    expect(screen.getByText('RS').style.backgroundColor).toBe('')
    expect(screen.getByText('RS').className).toContain('bg-v3-raised')
  })

  it('ignores a CSS class name passed as a colour', () => {
    render(<GAvatar name="Ria Sen" userId="u1" color="from-[var(--logo)] to-[var(--logo-fallback)]" />)
    expect(screen.getByText('RS').style.backgroundColor).toBe('')
  })
})
