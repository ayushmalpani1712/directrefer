import { describe, expect, it } from 'vitest'
import { profileIntro } from '@/lib/profileIntro'

const LONG = 'MBA Finance and Marketing student with SAP certification and finance internship experience, skilled in financial analysis, modelling, reconciliation and Excel.'

describe('profileIntro', () => {
  it('keeps a short headline as the position line', () => {
    expect(profileIntro('Delivery Manager', 'I lead delivery.')).toEqual({ position: 'Delivery Manager', about: 'I lead delivery.' })
  })
  it('moves a long headline into About and shows the latest job instead', () => {
    expect(profileIntro(LONG, '', [{ title: 'Finance Intern', org: 'HCLTech' }])).toEqual({ position: 'Finance Intern at HCLTech', about: LONG })
  })
  it('keeps the written About after a long headline', () => {
    expect(profileIntro(LONG, 'More about me.', []).about).toBe(`${LONG}\n\nMore about me.`)
    expect(profileIntro(LONG, 'More about me.', []).position).toBe('')
  })
  it('does not repeat text that is already the About', () => {
    expect(profileIntro(LONG, LONG, []).about).toBe(LONG)
  })
  it('skips placeholder job titles', () => {
    expect(profileIntro(LONG, '', [{ title: '.', org: 'X' }, { title: '| Analyst', org: '.' }]).position).toBe('Analyst')
  })
})
