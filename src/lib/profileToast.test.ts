import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))

import { toast } from 'sonner'
import { PROFILE_TOAST_ID, profileCompleteToast, profileSavedToast, resetProfileToast } from '@/lib/profileToast'

describe('profile save toasts', () => {
  beforeEach(() => {
    vi.mocked(toast.success).mockClear()
    resetProfileToast()
  })

  it('shows the saved message in the shared slot', () => {
    profileSavedToast('Profile updated', 1000)
    expect(toast.success).toHaveBeenCalledWith('Profile updated', { id: PROFILE_TOAST_ID })
  })

  it('lets the completion message replace the saved message', () => {
    profileSavedToast('Profile updated', 1000)
    profileCompleteToast('All set', 1200)
    expect(toast.success).toHaveBeenLastCalledWith('All set', { id: PROFILE_TOAST_ID })
  })

  it('skips the saved message right after the completion message', () => {
    profileCompleteToast('All set', 1000)
    profileSavedToast('Profile updated', 2500)
    expect(toast.success).toHaveBeenCalledTimes(1)
    profileSavedToast('Profile updated', 9000)
    expect(toast.success).toHaveBeenCalledTimes(2)
  })
})
