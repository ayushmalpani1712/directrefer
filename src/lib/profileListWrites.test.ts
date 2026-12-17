import { describe, expect, it } from 'vitest'
import ctx from '../context/AppContext.tsx?raw'

const LIST_FIELDS = ['experience', 'education', 'projects', 'languages', 'certifications', 'achievements', 'open_positions']

describe('profile lists are saved as real lists', () => {
  it.each(LIST_FIELDS)('%s is never written as JSON text', (field) => {
    expect(ctx).not.toMatch(new RegExp(`\\b${field}\\s*[:=]\\s*JSON\\.stringify\\(`))
  })
})
