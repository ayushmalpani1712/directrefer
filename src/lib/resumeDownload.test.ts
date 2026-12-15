import { describe, it, expect } from 'vitest'
import { resumeDownloadAction } from './resumeDownload'

describe('resumeDownloadAction', () => {
  it('asks for an upload when there is no resume', () => {
    expect(resumeDownloadAction(undefined)).toBe('none')
  })
  it('opens the stored file when it has a link', () => {
    expect(resumeDownloadAction({ name: 'cv.pdf', url: 'resumes/u/cv.pdf' })).toBe('open')
  })
  it('reports a missing file instead of making a fake one when the link is gone', () => {
    expect(resumeDownloadAction({ name: 'cv.pdf' })).toBe('missing')
    expect(resumeDownloadAction({ name: 'cv.pdf', url: '  ' })).toBe('missing')
  })
})
