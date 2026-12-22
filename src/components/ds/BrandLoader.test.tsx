import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrandLoader, BootScreen } from '@/components/ds/BrandLoader'

describe('BrandLoader', () => {
  it('shows only the logo symbol, announced as loading, with no company name', () => {
    render(<BrandLoader />)
    const status = screen.getByRole('status', { name: 'Loading' })
    const img = status.querySelector('img')
    expect(img?.getAttribute('src')).toBe('/logo-mark.png')
    expect(img?.getAttribute('alt')).toBe('')
    expect(status.textContent).toBe('')
  })

  it('keeps the logo proportions and never spins', () => {
    render(<BrandLoader size="lg" label="Signing you in" />)
    const img = screen.getByRole('status', { name: 'Signing you in' }).querySelector('img')
    expect(img?.getAttribute('width')).toBe('512')
    expect(img?.getAttribute('height')).toBe('385')
    expect(img?.className).toContain('w-auto')
    expect(img?.className).toContain('brand-loader')
    expect(img?.className).not.toContain('animate-spin')
  })
})

describe('BootScreen', () => {
  it('shows the logo symbol together with the DirectRefer name on the full-screen opening loader', () => {
    render(<BootScreen />)
    const status = screen.getByRole('status', { name: 'Loading DirectRefer' })
    expect(status.querySelector('img')?.getAttribute('src')).toBe('/logo-mark.png')
    expect(status.textContent).toBe('DirectRefer')
    expect(status.className).toContain('min-h-dvh')
  })
})
