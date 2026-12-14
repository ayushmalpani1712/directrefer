import { describe, it, expect } from 'vitest'
import { validateChatFile, CHAT_FILE_MAX_BYTES } from './chatFile'

const f = (name: string, size: number, type = '') => ({ name, size, type }) as File

describe('validateChatFile', () => {
  it('accepts documents and images up to 10 MB', () => {
    expect(validateChatFile(f('resume.pdf', 1_000_000, 'application/pdf'))).toBeNull()
    expect(validateChatFile(f('shot.PNG', CHAT_FILE_MAX_BYTES, 'image/png'))).toBeNull()
  })

  it('rejects files over 10 MB', () => {
    expect(validateChatFile(f('big.pdf', CHAT_FILE_MAX_BYTES + 1))).toMatch(/10 MB/)
  })

  it('rejects types outside the list, including executables and html', () => {
    expect(validateChatFile(f('run.exe', 10))).toMatch(/type/)
    expect(validateChatFile(f('page.html', 10, 'text/html'))).toMatch(/type/)
    expect(validateChatFile(f('noext', 10))).toMatch(/type/)
  })

  it('rejects empty files', () => {
    expect(validateChatFile(f('empty.pdf', 0))).toMatch(/empty/)
  })
})
