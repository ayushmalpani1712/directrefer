import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { TextListCard } from './TextListCard'

const setup = (items: string[], onSave = vi.fn().mockResolvedValue(true)) => {
  render(<TextListCard title="Certifications" noun="certification" items={items} onSave={onSave} placeholder="e.g. AWS Cloud Practitioner" />)
  return onSave
}

describe('TextListCard', () => {
  it('shows each item and a pencil to edit them', () => {
    setup(['AWS Cloud Practitioner', 'Google Data Analytics'])
    expect(screen.getByText('AWS Cloud Practitioner')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit certifications' })).toBeInTheDocument()
  })

  it('adds an item and saves the whole list as an array', async () => {
    const onSave = setup(['AWS Cloud Practitioner'])
    fireEvent.click(screen.getByRole('button', { name: 'Edit certifications' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add certification' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Certification 2' }), { target: { value: '  Scrum Master  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(['AWS Cloud Practitioner', 'Scrum Master']))
  })

  it('edits an item in place', async () => {
    const onSave = setup(['AWS Cloud Practitioner', 'Scrum Master'])
    fireEvent.click(screen.getByRole('button', { name: 'Edit certifications' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Certification 1' }), { target: { value: 'AWS Solutions Architect' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(['AWS Solutions Architect', 'Scrum Master']))
  })

  it('deletes only the chosen item, even when two are identical', async () => {
    const onSave = setup(['Scrum Master', 'Scrum Master', 'AWS'])
    fireEvent.click(screen.getByRole('button', { name: 'Edit certifications' }))
    fireEvent.click(screen.getAllByRole('button', { name: /^Remove / })[2])
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(['Scrum Master', 'Scrum Master']))
  })

  it('drops blank rows and keeps the editor open when saving fails', async () => {
    const onSave = setup(['AWS'], vi.fn().mockResolvedValue(false))
    fireEvent.click(screen.getByRole('button', { name: 'Edit certifications' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add certification' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(['AWS']))
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
  })

  it('can be emptied completely', async () => {
    const onSave = setup(['AWS'])
    fireEvent.click(screen.getByRole('button', { name: 'Edit certifications' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove AWS' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith([]))
  })
})
