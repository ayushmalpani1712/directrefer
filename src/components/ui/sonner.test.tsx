import { describe, it, expect, vi } from 'vitest'
import { render, act, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { Toaster } from './sonner'

vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'dark' }) }))

describe('Toaster', () => {
  it('gives toasts real colours from the theme tokens', async () => {
    render(<Toaster />)
    act(() => { toast('A new version is ready') })
    const list = await waitFor(() => {
      const el = document.querySelector('[data-sonner-toaster]')
      if (!el) throw new Error('no toaster')
      return el as HTMLElement
    })
    const style = list.getAttribute('style') ?? ''
    expect(style).toContain('--normal-bg: hsl(var(--popover))')
    expect(style).toContain('--normal-text: hsl(var(--popover-foreground))')
    expect(style).toContain('--normal-border: hsl(var(--border))')
    expect(style).toContain('--mobile-offset-bottom: calc(80px + env(safe-area-inset-bottom, 0px))')
  })
})
