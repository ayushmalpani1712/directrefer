import { describe, expect, it } from 'vitest'
import css from '../index.css?raw'
import { buttonVariants } from '@/components/ui/button'
import { dsButtonVariants } from '@/components/ds/Button'

const rule = css.replace(/\r\n/g, '\n').match(/@media \(pointer: coarse\) \{([\s\S]*?)\n\}/)?.[1] ?? ''

describe('compact buttons keep a phone-sized tap area', () => {
  it('touch screens get an invisible area of at least 44px around .tap-target', () => {
    expect(rule).toMatch(/:where\(\.tap-target\)\s*\{\s*position: relative;/)
    expect(rule).toMatch(/\.tap-target::after[\s\S]*width: max\(100%, 44px\)/)
    expect(rule).toMatch(/\.tap-target::after[\s\S]*height: max\(100%, 44px\)/)
  })

  it('both shared buttons carry it at every size', () => {
    for (const size of ['default', 'sm', 'lg', 'icon'] as const) expect(buttonVariants({ size })).toMatch(/\btap-target\b/)
    for (const size of ['sm', 'md', 'lg', 'icon'] as const) expect(dsButtonVariants({ size })).toMatch(/\btap-target\b/)
  })

  it('the design-system button is 40px by default, never taller than 44px, with no glow', () => {
    expect(dsButtonVariants({ size: 'md' })).toMatch(/\bh-10\b/)
    expect(dsButtonVariants({ size: 'lg' })).toMatch(/\bh-11\b/)
    expect(dsButtonVariants({ size: 'sm' })).toMatch(/\bh-9\b/)
    expect(dsButtonVariants({ variant: 'primary' })).not.toMatch(/shadow-\[/)
  })
})
