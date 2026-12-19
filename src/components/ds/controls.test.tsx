import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { X } from 'lucide-react'
import { IconButton } from './IconButton'
import { BackButton } from './BackButton'
import { SegmentedTabs } from './SegmentedTabs'

describe('IconButton', () => {
  it('is named by its label for screen readers and as a tooltip', () => {
    const onClick = vi.fn()
    render(<IconButton label="Close preview" onClick={onClick}><X /></IconButton>)
    const b = screen.getByRole('button', { name: 'Close preview' })
    expect(b).toHaveAttribute('title', 'Close preview')
    fireEvent.click(b)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('BackButton', () => {
  it('is a link when given a destination', () => {
    render(<MemoryRouter><BackButton to="/guides" label="Back to guides" /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Back to guides' })).toHaveAttribute('href', '/guides')
  })
  it('is a button called Back that runs the given action', () => {
    const onClick = vi.fn()
    render(<MemoryRouter><BackButton onClick={onClick} /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('SegmentedTabs', () => {
  const tabs = [{ key: 'all', label: 'All', count: 4 }, { key: 'open', label: 'Open' }, { key: 'done', label: 'Closed' }]
  it('marks the selected tab and reports a click', () => {
    const onChange = vi.fn()
    render(<SegmentedTabs label="Filter" tabs={tabs} value="open" onChange={onChange} />)
    expect(screen.getByRole('tablist', { name: 'Filter' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Open' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: /All/ })).toHaveAttribute('aria-selected', 'false')
    fireEvent.click(screen.getByRole('tab', { name: 'Closed' }))
    expect(onChange).toHaveBeenCalledWith('done')
  })
  it('moves with the arrow keys and wraps around', () => {
    const onChange = vi.fn()
    render(<SegmentedTabs label="Filter" tabs={tabs} value="done" onChange={onChange} />)
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Closed' }), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith('all')
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Closed' }), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith('open')
  })
  it('only the selected tab is in the tab order', () => {
    render(<SegmentedTabs label="Filter" tabs={tabs} value="open" onChange={() => {}} />)
    expect(screen.getByRole('tab', { name: 'Open' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('tab', { name: 'Closed' })).toHaveAttribute('tabindex', '-1')
  })
})
