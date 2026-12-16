import { describe, it, expect } from 'vitest'
import { pageItemsToText, type PdfItem } from '@/lib/pdfLayout'

const item = (str: string, x: number, y: number, width = str.length * 5, height = 10): PdfItem => ({
  str,
  transform: [height, 0, 0, height, x, y],
  width,
  height,
})

describe('pageItemsToText', () => {
  it('puts items on different baselines on separate lines', () => {
    const text = pageItemsToText([item('Asha Rao', 50, 800), item('Experience', 50, 760), item('Analyst', 50, 740)], 600)
    expect(text.split('\n').filter(Boolean)).toEqual(['Asha Rao', 'Experience', 'Analyst'])
  })

  it('joins pieces of one baseline in reading order', () => {
    const text = pageItemsToText([item('Engineer', 110, 700), item('Software', 50, 700, 55)], 600)
    expect(text.trim()).toBe('Software Engineer')
  })

  it('does not add a space between glyph runs that touch', () => {
    const text = pageItemsToText([item('Develop', 50, 700, 35), item('ment', 85, 700, 20)], 600)
    expect(text.trim()).toBe('Development')
  })

  it('marks a wide gap inside a line with a separator', () => {
    const text = pageItemsToText([item('Software Engineer', 50, 700, 85), item('Jan 2020 - Present', 400, 700, 90)], 600)
    expect(text.trim()).toBe('Software Engineer | Jan 2020 - Present')
  })

  it('reads a two-column page column by column', () => {
    const items: PdfItem[] = [
      item('Skills', 40, 760, 40),
      item('Experience', 260, 752, 60),
      item('Python', 40, 740, 40),
      item('Analyst at Zeta', 260, 732, 90),
      item('SQL', 40, 720, 20),
      item('Jan 2021 - Present', 260, 712, 100),
    ]
    const lines = pageItemsToText(items, 600).split('\n').filter(Boolean)
    expect(lines).toEqual(['Skills', 'Python', 'SQL', 'Experience', 'Analyst at Zeta', 'Jan 2021 - Present'])
  })

  it('keeps a full-width name above the columns', () => {
    const items: PdfItem[] = [
      item('Meera Iyer Product Designer', 150, 800, 300),
      item('Skills', 40, 760, 40),
      item('Experience', 260, 752, 60),
      item('Figma', 40, 740, 30),
      item('Designer at Kite', 260, 732, 90),
      item('Sketch', 40, 720, 35),
      item('Mar 2019 - Present', 260, 712, 100),
    ]
    const lines = pageItemsToText(items, 600).split('\n').filter(Boolean)
    expect(lines[0]).toBe('Meera Iyer Product Designer')
    expect(lines.slice(1)).toEqual(['Skills', 'Figma', 'Sketch', 'Experience', 'Designer at Kite', 'Mar 2019 - Present'])
  })

  it('keeps right-aligned dates on the same line as their job in a single-column page', () => {
    const items: PdfItem[] = [
      item('Analyst, Zeta Labs', 40, 760, 90),
      item('Jan 2021 - Present', 460, 760, 90),
      item('Built dashboards for sales', 40, 745, 130),
      item('Cut report time in half', 40, 730, 115),
      item('Intern, Kite', 40, 700, 60),
      item('May 2020 - Dec 2020', 460, 700, 95),
      item('Wrote SQL reports', 40, 685, 85),
    ]
    const lines = pageItemsToText(items, 600).split('\n').filter(Boolean)
    expect(lines[0]).toBe('Analyst, Zeta Labs | Jan 2021 - Present')
    expect(lines).toContain('Intern, Kite | May 2020 - Dec 2020')
  })

  it('leaves a blank line at a large vertical gap', () => {
    const text = pageItemsToText([item('Summary', 50, 800), item('Experience', 50, 700)], 600)
    expect(text).toContain('Summary\n\nExperience')
  })

  it('falls back to joining with spaces when positions are missing', () => {
    expect(pageItemsToText([{ str: 'Senior' }, { str: 'Engineer' }], 0).trim()).toBe('Senior Engineer')
  })

  it('reads a LinkedIn sidebar page by columns even when the main column has wide ragged-right space', () => {
    const left: Array<[string, number, number]> = [
      ['Contact', 790, 45], ['priya.sharma@example.com', 775, 134], ['Top Skills', 726, 56], ['Equity Research', 710, 77],
      ['Financial Modeling', 697, 88], ['Languages', 660, 63], ['English (Full Professional)', 644, 122],
      ['Hindi (Native or Bilingual)', 631, 119], ['Certifications', 607, 77], ['NISM Series V-A: Mutual', 592, 116],
    ]
    const right: Array<[string, number, number]> = [
      ['Priya Sharma', 802, 128], ['Equity Research Analyst at Kotak Securities', 786, 204], ['Summary', 749, 55],
      ['Equity research analyst covering banking and NBFC stocks for institutional clients', 733, 379],
      ['Experience', 698, 64], ['Kotak Securities', 682, 82], ['Equity Research Analyst', 669, 114],
      ['June 2021 - Present (3 years 7 months)', 655, 185], ['Education', 572, 58],
      ['Bachelor of Commerce - BCom, Finance (2016 - 2019)', 543, 261],
    ]
    const text = pageItemsToText(
      [...left.map(([s, y, w]) => item(s, 31.5, y, w, 10.5)), ...right.map(([s, y, w]) => item(s, 192, y, w, 10.5))],
      596,
    )
    expect(text).not.toContain(' | ')
    const lines = text.split('\n').filter(Boolean)
    expect(lines.indexOf('NISM Series V-A: Mutual')).toBeLessThan(lines.indexOf('Priya Sharma'))
    expect(lines.slice(lines.indexOf('Priya Sharma'), lines.indexOf('Priya Sharma') + 2)).toEqual([
      'Priya Sharma',
      'Equity Research Analyst at Kotak Securities',
    ])
  })

  it('joins a long item that wrapped onto a second, more tightly spaced line', () => {
    const rows: Array<[string, number, number]> = [
      ['Certifications', 620, 70], ['NISM Series V-A: Mutual', 600, 116], ['Fund Distributors', 588, 80],
      ['NISM Series VIII: Equity', 574.5, 113], ['Derivatives', 562.5, 52], ['CFA Level 1', 549, 55], ['Six Sigma Green Belt', 535.5, 95],
    ]
    const text = pageItemsToText(rows.map(([s, y, w]) => item(s, 31.5, y, w, 10.5)), 596)
    expect(text.split('\n').filter(Boolean)).toEqual([
      'Certifications',
      'NISM Series V-A: Mutual Fund Distributors',
      'NISM Series VIII: Equity Derivatives',
      'CFA Level 1',
      'Six Sigma Green Belt',
    ])
  })

  it('keeps evenly spaced lines apart even when they fill the column', () => {
    const rows: Array<[string, number, number]> = [
      ['English (Full Professional)', 644, 122], ['Hindi (Native or Bilingual)', 630.5, 119],
      ['Marathi (Limited Working)', 617, 118], ['Tamil (Elementary)', 603.5, 85], ['Kannada (Elementary)', 590, 95],
    ]
    const text = pageItemsToText(rows.map(([s, y, w]) => item(s, 31.5, y, w, 10.5)), 596)
    expect(text.split('\n').filter(Boolean)).toHaveLength(5)
  })
})
