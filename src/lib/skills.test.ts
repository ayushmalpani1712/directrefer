import { describe, it, expect } from 'vitest'
import { normalizeSkills, mergeSkills } from './skills'

describe('normalizeSkills', () => {
  it('splits a comma-joined entry into separate skills', () => {
    expect(normalizeSkills(['React, Node.js, SQL'])).toEqual(['React', 'Node.js', 'SQL'])
  })
  it('splits on semicolons, pipes, bullets and new lines too', () => {
    expect(normalizeSkills(['Go; Rust | Kafka\nDocker • AWS'])).toEqual(['Go', 'Rust', 'Kafka', 'Docker', 'AWS'])
  })
  it('keeps skills whose names contain slashes, ampersands, plus signs or dots', () => {
    expect(normalizeSkills(['UI/UX', 'R&D', 'C++', 'C#', '.NET'])).toEqual(['UI/UX', 'R&D', 'C++', 'C#', '.NET'])
  })
  it('removes empty entries and extra spaces', () => {
    expect(normalizeSkills(['  React  ', '', ' , ', 'Machine   Learning'])).toEqual(['React', 'Machine Learning'])
  })
  it('drops case-insensitive duplicates and keeps the first spelling', () => {
    expect(normalizeSkills(['React', 'react', 'REACT, Vue'])).toEqual(['React', 'Vue'])
  })
  it('leaves an entry whole when splitting it would break up a sentence', () => {
    const sentence = 'Built data pipelines for analytics, mentored three junior engineers on the team'
    expect(normalizeSkills([sentence])).toEqual([sentence])
  })
  it('leaves skills alone when they were already entered one by one, even if a name contains a comma', () => {
    const entered = ['Governance, Metrics & Leadership Reporting', 'Corporate Banking, Java/Spring Boot & APIs', 'GenAI adoption']
    expect(normalizeSkills(entered)).toEqual(entered)
  })
  it('accepts a single string, a JSON-encoded list, or nothing', () => {
    expect(normalizeSkills('Python, SQL')).toEqual(['Python', 'SQL'])
    expect(normalizeSkills('["Python","SQL"]')).toEqual(['Python', 'SQL'])
    expect(normalizeSkills(null)).toEqual([])
    expect(normalizeSkills(undefined)).toEqual([])
  })
})

describe('mergeSkills', () => {
  it('adds pasted comma lists as separate skills without duplicates', () => {
    expect(mergeSkills(['React'], 'react, TypeScript, Node')).toEqual(['React', 'TypeScript', 'Node'])
  })
})
