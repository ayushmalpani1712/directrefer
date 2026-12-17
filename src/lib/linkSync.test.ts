import { describe, it, expect } from 'vitest'
import { linksToSave } from './linkSync'

const saved = { linkedin: 'https://linkedin.com/in/a', github: 'https://github.com/a', website: '' }

describe('linksToSave', () => {
  it('never blanks a saved link when the form was empty', () => {
    expect(linksToSave({ linkedin: '', github: '', website: '' }, saved)).toBeNull()
  })

  it('saves a link the person changed or added', () => {
    expect(linksToSave({ linkedin: 'https://linkedin.com/in/b', github: '', website: 'https://a.dev' }, saved))
      .toEqual({ linkedin: 'https://linkedin.com/in/b', github: 'https://github.com/a', website: 'https://a.dev' })
  })

  it('does nothing when nothing changed', () => {
    expect(linksToSave({ linkedin: ' https://linkedin.com/in/a ', github: 'https://github.com/a', website: '' }, saved)).toBeNull()
  })
})
