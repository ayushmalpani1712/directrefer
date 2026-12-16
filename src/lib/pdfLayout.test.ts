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
})
