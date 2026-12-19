import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { VerificationRecord } from '@/lib/verification'

const api = vi.hoisted(() => ({
  fetchMyVerifications: vi.fn(),
  sendWorkEmailCode: vi.fn(),
  submitWorkEmailCode: vi.fn(),
  requestProfileReview: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), message: vi.fn() }))

vi.mock('sonner', () => ({ toast }))
vi.mock('@/lib/verification', async (orig) => ({ ...(await orig<typeof import('@/lib/verification')>()), ...api }))

import { VerificationCard } from '@/components/settings/VerificationCard'

const future = new Date(Date.now() + 150 * 86_400_000).toISOString()
const rec = (over: Partial<VerificationRecord>): VerificationRecord => ({
  id: 'r1', level: 'work_email', status: 'active', company_domain: 'acme.com', company_name: 'Acme', profile_url: null,
  flags: [], user_note: null, admin_note: null, verified_at: new Date().toISOString(), expires_at: future, created_at: new Date().toISOString(), ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  api.fetchMyVerifications.mockResolvedValue([])
})

describe('VerificationCard', () => {
  it('offers both checks to a professional who has done neither, and says how they sign in', async () => {
    render(<VerificationCard userId="u1" role="professional" signInMethod="Google" />)
    expect(await screen.findByRole('button', { name: 'Verify work email' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ask for a review' })).toBeInTheDocument()
    expect(screen.getByText('You sign in with Google.')).toBeInTheDocument()
  })

  it('does not offer a profile review to a recruiter', async () => {
    render(<VerificationCard userId="u1" role="recruiter" signInMethod="email" />)
    await screen.findByRole('button', { name: 'Verify work email' })
    expect(screen.queryByText('Profile review')).not.toBeInTheDocument()
  })

  it('shows an active work email check with its domain and no button', async () => {
    api.fetchMyVerifications.mockResolvedValue([rec({})])
    render(<VerificationCard userId="u1" role="professional" signInMethod="Google" />)
    expect(await screen.findByText('Verified')).toBeInTheDocument()
    expect(screen.getByText(/@acme\.com address/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Verify work email' })).not.toBeInTheDocument()
  })

  it('sends a code, then says a reviewer will check when the code is right but needs a review', async () => {
    api.sendWorkEmailCode.mockResolvedValue({ ok: true, message: 'Code sent. Check your work inbox.' })
    api.submitWorkEmailCode.mockResolvedValue({ ok: true, review: true, message: 'Your code was right. A reviewer will check this one.' })
    const user = userEvent.setup()
    render(<VerificationCard userId="u1" role="professional" signInMethod="Google" />)
    await user.click(await screen.findByRole('button', { name: 'Verify work email' }))
    await user.type(screen.getByLabelText('Work email'), 'me@acme.com')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    expect(api.sendWorkEmailCode).toHaveBeenCalledWith('me@acme.com')
    await user.type(await screen.findByLabelText('6-digit code'), '123456')
    api.fetchMyVerifications.mockResolvedValue([rec({ status: 'pending_review', verified_at: null, expires_at: null })])
    await user.click(screen.getByRole('button', { name: 'Check code' }))
    expect(api.submitWorkEmailCode).toHaveBeenCalledWith('u1', '123456')
    await waitFor(() => expect(toast.message).toHaveBeenCalledWith('Your code was right. A reviewer will check this one.'))
    expect(toast.success).not.toHaveBeenCalled()
    expect(await screen.findByText('With a reviewer')).toBeInTheDocument()
  })

  it('shows a wrong-code message inside the dialog and keeps it open', async () => {
    api.sendWorkEmailCode.mockResolvedValue({ ok: true, message: 'Code sent.' })
    api.submitWorkEmailCode.mockResolvedValue({ ok: false, message: 'That code is not right. Try again.' })
    const user = userEvent.setup()
    render(<VerificationCard userId="u1" role="professional" signInMethod="Google" />)
    await user.click(await screen.findByRole('button', { name: 'Verify work email' }))
    await user.type(screen.getByLabelText('Work email'), 'me@acme.com')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await user.type(await screen.findByLabelText('6-digit code'), '000000')
    await user.click(screen.getByRole('button', { name: 'Check code' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is not right. Try again.')
    expect(screen.getByLabelText('6-digit code')).toBeInTheDocument()
  })

  it('refuses an email without an @ before calling the server', async () => {
    const user = userEvent.setup()
    render(<VerificationCard userId="u1" role="professional" signInMethod="Google" />)
    await user.click(await screen.findByRole('button', { name: 'Verify work email' }))
    await user.type(screen.getByLabelText('Work email'), 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    expect(api.sendWorkEmailCode).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your full work email address.')
  })

  it('shows the reviewer\'s question and sends the reply', async () => {
    api.fetchMyVerifications.mockResolvedValue([rec({ id: 'p1', level: 'profile_review', status: 'needs_info', company_domain: null, admin_note: 'Please make your LinkedIn profile public.' })])
    api.requestProfileReview.mockResolvedValue({ ok: true, message: 'Sent to a reviewer.' })
    const user = userEvent.setup()
    render(<VerificationCard userId="u1" role="professional" signInMethod="Google" />)
    expect(await screen.findByText('Please make your LinkedIn profile public.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Send reply' }))
    await user.type(screen.getByLabelText('Note for the reviewer (optional)'), 'It is public now.')
    await user.click(screen.getByRole('button', { name: 'Send to a reviewer' }))
    expect(api.requestProfileReview).toHaveBeenCalledWith('It is public now.')
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Sent to a reviewer.'))
  })

  it('says so and offers a retry when the status cannot be loaded', async () => {
    api.fetchMyVerifications.mockRejectedValueOnce(new Error('offline'))
    const user = userEvent.setup()
    render(<VerificationCard userId="u1" role="professional" signInMethod="Google" />)
    expect(await screen.findByText('We could not load your verification status.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Verify work email' })).toBeInTheDocument()
  })
})
