import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { QueueItem } from '@/lib/verification'

const api = vi.hoisted(() => ({ fetchVerificationQueue: vi.fn(), adminReviewVerification: vi.fn() }))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
const log = vi.hoisted(() => ({ logAdminAction: vi.fn() }))

vi.mock('sonner', () => ({ toast }))
vi.mock('@/lib/log', () => log)
vi.mock('@/lib/verification', async (orig) => ({ ...(await orig<typeof import('@/lib/verification')>()), ...api }))

import { VerificationQueue } from '@/components/admin/VerificationQueue'

const item = (over: Partial<QueueItem>): QueueItem => ({
  id: 'v1', user_id: 'u1', level: 'work_email', status: 'pending_review', company_domain: 'othercorp.com', company_name: 'Acme', profile_url: null,
  flags: ['company_mismatch'], user_note: null, admin_note: null, verified_at: null, expires_at: null, created_at: '2026-12-19T10:00:00Z',
  full_name: 'Priya Raman', email: 'priya@example.com', ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  api.fetchVerificationQueue.mockResolvedValue([item({})])
  api.adminReviewVerification.mockResolvedValue({ ok: true, message: 'Done' })
})

describe('VerificationQueue', () => {
  it('shows why a work email is waiting and the three decisions', async () => {
    render(<VerificationQueue />)
    expect(await screen.findByText('Priya Raman')).toBeInTheDocument()
    expect(screen.getByText('Email domain does not match the profile company')).toBeInTheDocument()
    expect(screen.getByText('@othercorp.com')).toBeInTheDocument()
    expect(screen.getByText('Acme')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ask for more' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument()
    expect(screen.getByText('1 waiting, 0 decided')).toBeInTheDocument()
  })

  it('approves in one click, records it and reloads', async () => {
    const user = userEvent.setup()
    render(<VerificationQueue />)
    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    expect(api.adminReviewVerification).toHaveBeenCalledWith('v1', 'approve', undefined)
    await waitFor(() => expect(api.fetchVerificationQueue).toHaveBeenCalledTimes(2))
    expect(log.logAdminAction).toHaveBeenCalledWith('verification_approve', 'v1', { level: 'work_email' })
    expect(toast.success).toHaveBeenCalledWith('Approved')
  })

  it('will not reject without a reason, then sends the reason', async () => {
    const user = userEvent.setup()
    render(<VerificationQueue />)
    await user.click(await screen.findByRole('button', { name: 'Reject' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Reject' }))
    expect(api.adminReviewVerification).not.toHaveBeenCalled()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Write a short note the person will see.')
    await user.type(within(dialog).getByLabelText('Note the person will see'), 'This is not your current company.')
    await user.click(within(dialog).getByRole('button', { name: 'Reject' }))
    expect(api.adminReviewVerification).toHaveBeenCalledWith('v1', 'reject', 'This is not your current company.')
  })

  it('asks for more information with a note', async () => {
    const user = userEvent.setup()
    render(<VerificationQueue />)
    await user.click(await screen.findByRole('button', { name: 'Ask for more' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Note the person will see'), 'Which company are you at now?')
    await user.click(within(dialog).getByRole('button', { name: 'Send question' }))
    expect(api.adminReviewVerification).toHaveBeenCalledWith('v1', 'needs_info', 'Which company are you at now?')
  })

  it('shows a profile review with its link and the person\'s note', async () => {
    api.fetchVerificationQueue.mockResolvedValue([item({ level: 'profile_review', company_domain: null, flags: [], profile_url: 'https://www.linkedin.com/in/priya', user_note: 'I am a contractor.' })])
    render(<VerificationQueue />)
    const link = await screen.findByRole('link', { name: /Open LinkedIn profile/ })
    expect(link).toHaveAttribute('href', 'https://www.linkedin.com/in/priya')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByText('I am a contractor.')).toBeInTheDocument()
  })

  it('does not link to an address that is not a web link', async () => {
    api.fetchVerificationQueue.mockResolvedValue([item({ level: 'profile_review', profile_url: 'javascript:alert(1)' })])
    render(<VerificationQueue />)
    await screen.findByText('Priya Raman')
    expect(screen.queryByRole('link', { name: /Open LinkedIn profile/ })).not.toBeInTheDocument()
  })

  it('offers only removal for an active verification', async () => {
    api.fetchVerificationQueue.mockResolvedValue([item({ status: 'active', flags: [], verified_at: '2026-12-19T10:00:00Z', expires_at: '2027-06-17T10:00:00Z' })])
    render(<VerificationQueue />)
    expect(await screen.findByRole('button', { name: 'Remove' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.getByText('0 waiting, 1 decided')).toBeInTheDocument()
  })

  it('shows the server message when a decision fails', async () => {
    api.adminReviewVerification.mockResolvedValue({ ok: false, message: 'That action does not fit this verification\'s current state.' })
    const user = userEvent.setup()
    render(<VerificationQueue />)
    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('That action does not fit this verification\'s current state.'))
    expect(log.logAdminAction).not.toHaveBeenCalled()
  })

  it('has an empty state and a failure state with retry', async () => {
    api.fetchVerificationQueue.mockResolvedValueOnce([])
    const { unmount } = render(<VerificationQueue />)
    expect(await screen.findByText('Nothing is waiting for review.')).toBeInTheDocument()
    unmount()
    api.fetchVerificationQueue.mockRejectedValueOnce(new Error('offline'))
    const user = userEvent.setup()
    render(<VerificationQueue />)
    expect(await screen.findByText('We could not load the verification queue.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Priya Raman')).toBeInTheDocument()
  })
})
