import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LanguagesCard } from '@/components/profile/LanguagesCard'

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
