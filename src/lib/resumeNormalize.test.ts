import { describe, it, expect } from 'vitest'
import { normalizeResumeText } from '@/lib/resumeNormalize'

describe('normalizeResumeText', () => {
  it('expands ligatures and odd spaces', () => {
    expect(normalizeResumeText('Ofﬁce eﬀort ﬂow')).toBe('Office effort flow')
  })

  it('removes zero-width characters and soft hyphens', () => {
    expect(normalizeResumeText('Py​thon de­velop')).toBe('Python develop')
  })

  it('joins words split across lines by a hyphen', () => {
    expect(normalizeResumeText('Led develop-\nment of APIs')).toBe('Led development of APIs')
  })

  it('collapses letter-spaced headings', () => {
    expect(normalizeResumeText('E X P E R I E N C E\nAnalyst')).toBe('EXPERIENCE\nAnalyst')
    expect(normalizeResumeText('W O R K  E X P E R I E N C E')).toBe('WORK EXPERIENCE')
  })

  it('turns decorative bullets into plain bullets', () => {
    expect(normalizeResumeText('➢ Built APIs\n► Shipped app\n Led team')).toBe('• Built APIs\n• Shipped app\n• Led team')
  })

  it('tidies spaces and blank lines', () => {
    expect(normalizeResumeText('  Skills  \r\n\r\n\r\n\r\nPython\t\tSQL  ')).toBe('Skills\n\nPython SQL')
  })

  it('maps the minus sign to a hyphen in date ranges', () => {
    expect(normalizeResumeText('2020 − 2022')).toBe('2020 - 2022')
  })

  it('drops page footers like "Page 1 of 2"', () => {
    expect(normalizeResumeText('Education\nUniversity of Mumbai\n\nPage 1 of 2\nBCom\n  page 2 of 2  ')).toBe('Education\nUniversity of Mumbai\n\nBCom')
  })
})
