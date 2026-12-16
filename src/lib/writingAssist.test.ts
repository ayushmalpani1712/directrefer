import { describe, expect, it } from 'vitest'
import { assist, CASUAL_SWAPS, VERB_SWAPS, type AssistAction } from '@/lib/writingAssist'

const ACTIONS: AssistAction[] = ['improve', 'grammar', 'professional', 'concise']

const SAMPLES = [
  'i worked on the the payments app',
  'Basically I am really super passionate about coding!!! 🚀',
  'In order to deliver results, I led a team of five people.',
  'i helped the sales team and made reports weekly',
  'im gonna keep building stuff for students',
  'Software Engineer | React & Node.js',
  'I did   a lot of testing  and i fixed bugs',
  'Very good at talking to customers, literally every day',
  'worked on onboarding flows in order to cut churn',
  'i wanna mentor juniors because i like teaching!!',
]

function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []
}

describe('assist', () => {
  it('fixes grammar', () => {
    expect(assist('i  worked on the the payments app', 'grammar')).toBe('I worked on the payments app.')
  })

  it('improves verbs', () => {
    expect(assist('i worked on the payments app', 'improve')).toBe('I contributed to the payments app.')
  })

  it('keeps meaning when improving verbs', () => {
    expect(assist('I did not finish the course', 'improve')).toContain('did not')
    expect(assist('I made sure tests pass', 'improve')).toContain('made sure')
    const worked = assist('I worked on testing', 'improve')
    expect(worked).toContain('contributed to testing')
    expect(worked).not.toContain('built')
  })

  it('makes text professional', () => {
    const out = assist('Basically I am really super passionate about coding!!! 🚀', 'professional')
    expect(out).not.toContain('🚀')
    expect(out).not.toContain('!!!')
    expect(out).not.toContain('Basically')
    expect(out).not.toContain('super')
  })

  it('makes text concise', () => {
    expect(assist('In order to deliver results, I led a team of five people.', 'concise').startsWith('To deliver results')).toBe(true)
  })

  it('respects maxLength', () => {
    expect(assist('x'.repeat(300) + '. End.', 'concise', { maxLength: 120 }).length).toBeLessThanOrEqual(120)
    for (const action of ACTIONS) {
      expect(assist('word '.repeat(80), action, { maxLength: 50 }).length).toBeLessThanOrEqual(50)
    }
  })

  it('does not add a period to a headline', () => {
    expect(assist('software engineer | react & node.js', 'grammar')).toBe('Software engineer | react & node.js')
  })

  it('never invents words', () => {
    const allowed = new Set([...Object.values(VERB_SWAPS), ...Object.values(CASUAL_SWAPS)].flatMap(words))
    for (const action of ACTIONS) {
      for (const sample of SAMPLES) {
        const input = new Set(words(sample))
        for (const w of words(assist(sample, action))) {
          expect(input.has(w) || allowed.has(w), `${action}: "${w}" from "${sample}"`).toBe(true)
        }
      }
    }
  })

  it('returns empty for empty input', () => {
    for (const action of ACTIONS) {
      expect(assist('', action)).toBe('')
      expect(assist('   ', action)).toBe('')
    }
  })
})
