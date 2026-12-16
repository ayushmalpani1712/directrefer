import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
const langs = vi.hoisted(() => ({ state: { checked: true, available: false, items: [] as string[], save: vi.fn() } }))
vi.mock('@/hooks/useOtherRoleLanguages', () => ({ useOtherRoleLanguages: () => langs.state }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { LanguagesCard, OtherRoleLanguagesCard } from '@/components/profile/LanguagesCard'
import { toast } from 'sonner'

describe('LanguagesCard', () => {
  it('shows language tags and no edit button for visitors', () => {
    render(<LanguagesCard items={['English — Professional', 'Hindi — Native']} />)
    expect(screen.getByRole('heading', { name: 'Languages' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual(['English — Professional', 'Hindi — Native'])
    expect(screen.queryByRole('button', { name: 'Edit languages' })).toBeNull()
  })

  it('lets the owner add a language with a proficiency and saves the list', async () => {
    const onSave = vi.fn().mockResolvedValue(true)
    const ui = userEvent.setup()
    render(<LanguagesCard items={['English — Professional']} onSave={onSave} />)
    await ui.click(screen.getByRole('button', { name: 'Edit languages' }))
    await ui.click(screen.getByRole('button', { name: 'Add language' }))
    const names = screen.getAllByRole('textbox', { name: /Language \d/ })
    await ui.type(names[1], 'hindi')
    await ui.selectOptions(screen.getAllByRole('combobox', { name: /Proficiency \d/ })[1], 'Native')
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).toHaveBeenCalledWith(['English — Professional', 'Hindi — Native'])
    expect(await screen.findByRole('button', { name: 'Edit languages' })).toBeInTheDocument()
  })

  it('removes a language and drops blank rows', async () => {
    const onSave = vi.fn().mockResolvedValue(true)
    const ui = userEvent.setup()
    render(<LanguagesCard items={['English — Professional', 'Hindi']} onSave={onSave} />)
    await ui.click(screen.getByRole('button', { name: 'Edit languages' }))
    await ui.click(screen.getByRole('button', { name: 'Remove English' }))
    await ui.click(screen.getByRole('button', { name: 'Add language' }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).toHaveBeenCalledWith(['Hindi'])
  })

  it('keeps the editor open when saving fails, and Cancel restores the saved list', async () => {
    const onSave = vi.fn().mockResolvedValue(false)
    const ui = userEvent.setup()
    render(<LanguagesCard items={['English']} onSave={onSave} />)
    await ui.click(screen.getByRole('button', { name: 'Edit languages' }))
    await ui.clear(screen.getByRole('textbox', { name: 'Language 1' }))
    await ui.type(screen.getByRole('textbox', { name: 'Language 1' }), 'Tamil')
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('textbox', { name: 'Language 1' })).toHaveValue('Tamil')
    await ui.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual(['English'])
  })

  it('shows a prompt when empty for the owner', () => {
    render(<LanguagesCard items={[]} onSave={vi.fn()} />)
    expect(screen.getByText('Add the languages you speak.')).toBeInTheDocument()
  })
})

describe('OtherRoleLanguagesCard', () => {
  it('shows nothing until the profile can store languages', () => {
    langs.state = { checked: true, available: false, items: [], save: vi.fn() }
    const { container } = render(<OtherRoleLanguagesCard role="professional" userId="u1" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows and saves languages once available', async () => {
    const save = vi.fn().mockResolvedValue(true)
    langs.state = { checked: true, available: true, items: ['English — Fluent'], save }
    const ui = userEvent.setup()
    render(<OtherRoleLanguagesCard role="recruiter" userId="u1" />)
    expect(screen.getByRole('listitem')).toHaveTextContent('English — Fluent')
    await ui.click(screen.getByRole('button', { name: 'Edit languages' }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    expect(save).toHaveBeenCalledWith(['English — Fluent'])
    expect(toast.success).toHaveBeenCalledWith('Languages updated')
  })

  it('says so when saving fails', async () => {
    langs.state = { checked: true, available: true, items: ['English'], save: vi.fn().mockResolvedValue(false) }
    const ui = userEvent.setup()
    render(<OtherRoleLanguagesCard role="recruiter" userId="u1" />)
    await ui.click(screen.getByRole('button', { name: 'Edit languages' }))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    expect(toast.error).toHaveBeenCalledWith("Couldn't save your languages. Try again.")
  })
})
