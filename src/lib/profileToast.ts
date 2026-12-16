import { toast } from 'sonner'

export const PROFILE_TOAST_ID = 'profile-save'
const QUIET_AFTER_COMPLETE_MS = 4000

let completedAt = -Infinity

export function profileSavedToast(message: string, now = Date.now()) {
  if (now - completedAt < QUIET_AFTER_COMPLETE_MS) return
  toast.success(message, { id: PROFILE_TOAST_ID })
}

export function profileCompleteToast(message: string, now = Date.now()) {
  completedAt = now
  toast.success(message, { id: PROFILE_TOAST_ID })
}

export function resetProfileToast() {
  completedAt = -Infinity
}
