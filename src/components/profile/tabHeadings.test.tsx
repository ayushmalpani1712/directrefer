import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { AboutTab } from './AboutTab'
import { EducationTab } from './EducationTab'
import { ExperienceTab } from './ExperienceTab'
import { ProjectsTab } from './ProjectsTab'
import { SkillsTab } from './SkillsTab'

const noop = vi.fn()
const student = { headline: 'Hello', skills: ['Go'] } as unknown as ComponentProps<typeof AboutTab>['student']

const cases: [string, () => React.ReactElement, string[]][] = [
  ['About', () => <AboutTab student={student} onEdit={noop} />, ['About', 'Skills']],
  ['Education', () => <EducationTab education={[]} onAdd={noop} onEdit={noop} onDelete={noop} />, ['Education']],
  ['Experience', () => <ExperienceTab experience={[]} onAdd={noop} onEdit={noop} onDelete={noop} />, ['Experience']],
  ['Projects', () => <ProjectsTab projects={[]} onAdd={noop} onEdit={noop} onDelete={noop} />, ['Projects']],
  ['Skills', () => <SkillsTab skills={['Go']} onAdd={noop} onRemove={noop} />, ['Skills']],
]

describe('profile tab headings', () => {
  it.each(cases)('%s uses the same heading style as the other profile cards', (_name, make, titles) => {
    render(make())
    for (const title of titles) {
      const h = screen.getByRole('heading', { name: title })
      expect(h.className).not.toContain('uppercase')
      expect(h.className).toContain('text-foreground')
      expect(h.querySelector('svg')).not.toBeNull()
    }
  })
})
