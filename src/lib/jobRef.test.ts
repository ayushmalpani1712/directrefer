import { describe, it, expect } from 'vitest'
import { JOB_REF_MAX_LENGTH, parseJobRef } from '@/lib/jobRef'

describe('parseJobRef', () => {
  it('treats an empty box as no job ID', () => {
    expect(parseJobRef('')).toEqual({ ref: null })
    expect(parseJobRef('   ')).toEqual({ ref: null })
    expect(parseJobRef(undefined)).toEqual({ ref: null })
  })

  it('accepts common job ID shapes and tidies spaces', () => {
    expect(parseJobRef(' REQ-12345 ')).toEqual({ ref: 'REQ-12345' })
    expect(parseJobRef('JR  2026/0042')).toEqual({ ref: 'JR 2026/0042' })
    expect(parseJobRef('R_1001.2#A')).toEqual({ ref: 'R_1001.2#A' })
    expect(parseJobRef('7781234')).toEqual({ ref: '7781234' })
  })

  it('refuses markup, links and odd symbols', () => {
    expect(parseJobRef('<b>1</b>').ref).toBeNull()
    expect(parseJobRef('<b>1</b>').error).toBeTruthy()
    expect(parseJobRef('https://x.com/1?a=b').error).toBeTruthy()
    expect(parseJobRef('-123').error).toBeTruthy()
  })

  it('refuses an ID that is too long', () => {
    expect(parseJobRef('A'.repeat(JOB_REF_MAX_LENGTH)).ref).toHaveLength(JOB_REF_MAX_LENGTH)
    expect(parseJobRef('A'.repeat(JOB_REF_MAX_LENGTH + 1)).error).toContain('under 40')
  })
})
