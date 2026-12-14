import { describe, it, expect } from 'vitest'
import { validateJobEdit } from './JobEditModal'

const ok = { title: 'SDE', location: '', type: 'Full-time', salary: '', deadline: '', description: '', application_url: '' }

describe('validateJobEdit', () => {
  it('accepts a minimal job', () => expect(validateJobEdit(ok)).toEqual({}))
  it('requires a title', () => expect(validateJobEdit({ ...ok, title: '  ' }).title).toBeTruthy())
  it('requires a full https link when given', () => {
    expect(validateJobEdit({ ...ok, application_url: 'acme.com/jobs' }).application_url).toBeTruthy()
    expect(validateJobEdit({ ...ok, application_url: 'https://acme.com/jobs' })).toEqual({})
  })
})
