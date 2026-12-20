import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Switch } from './switch'
import { Checkbox } from './checkbox'

describe('Switch', () => {
  it('has one size, with a knob that fills the track height and a 44px touch area', () => {
    render(<Switch aria-label="Email notifications" />)
    const s = screen.getByRole('switch', { name: 'Email notifications' })
    expect(s.className).toContain('h-5')
    expect(s.className).toContain('w-9')
    expect(s.className).toContain('tap-target')
    const knob = s.querySelector('[data-slot="switch-thumb"]') as HTMLElement
    expect(knob.className).toContain('size-4')
    expect(knob.className).toContain('data-[state=checked]:translate-x-[18px]')
  })
})

describe('Checkbox', () => {
  it('has a 44px touch area', () => {
    render(<Checkbox aria-label="Select row" />)
    expect(screen.getByRole('checkbox', { name: 'Select row' }).className).toContain('tap-target')
  })
})
