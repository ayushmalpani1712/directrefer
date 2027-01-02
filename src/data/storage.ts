export const COOKIE_SUMMARY_PARTS = [
  'We use two first-party cookies, one for your last workspace and one for your sidebar, and browser storage to keep you signed in.',
  'We use no advertising cookies and no third-party analytics.',
]

export const COOKIE_SUMMARY = COOKIE_SUMMARY_PARTS.join(' ')

export const COOKIE_SHORT = 'We use cookies to keep you signed in and, if you accept, to count visits. No advertising.'

export interface StorageItem {
  name: string
  type: 'Cookie' | 'Local storage' | 'Session storage'
  purpose: string
  duration: string
}

export const STORAGE_ITEMS: StorageItem[] = [
  { name: 'sidebar_state', type: 'Cookie', purpose: 'Remembers if your sidebar is open or closed. Set only if you accept.', duration: '7 days' },
  { name: 'dr_active_workspace', type: 'Cookie', purpose: 'Remembers which workspace you used last. Set when you sign in and removed when you sign out.', duration: '30 days' },
  { name: 'g_state', type: 'Cookie', purpose: 'Set by Google on the sign-in page to remember if you closed its sign-in prompt.', duration: 'Set by Google' },
  { name: 'sb-*-auth-token', type: 'Local storage', purpose: 'Your sign-in session, issued by Supabase. Needed to keep you signed in, and sent to our database with each request.', duration: 'Until you sign out' },
  { name: 'dr_last_activity', type: 'Local storage', purpose: 'Signs you out after a long time without activity.', duration: 'Until cleared' },
  { name: 'dr_login_attempts, dr_rl_*', type: 'Local storage', purpose: 'Count recent attempts, to slow down repeated sign-ins and requests.', duration: 'Until cleared' },
  { name: 'dr_return_to', type: 'Local storage', purpose: 'The search you made before signing in, so that we can take you back to it.', duration: '1 hour' },
  { name: 'dr_side_more', type: 'Local storage', purpose: 'Remembers if you opened the longer menu.', duration: 'Until cleared' },
  { name: 'dr_cookie_consent', type: 'Local storage', purpose: 'Your choice on the cookie banner.', duration: 'Until cleared' },
  { name: 'theme', type: 'Local storage', purpose: 'Your light or dark theme.', duration: 'Until cleared' },
  { name: 'dr_active_role, dr_viewing_as, dr_signup_role', type: 'Local storage', purpose: 'The role and workspace you are using.', duration: 'Until cleared' },
  { name: 'dr_notif_prefs, dr_push_resume, dr_dismissed_announcements', type: 'Local storage', purpose: 'Your notification choices and the announcements you closed.', duration: 'Until cleared' },
  { name: 'dr_import_draft_*, dr_confirm_*, dr_job_alerts', type: 'Local storage', purpose: 'Unfinished profile imports, items waiting for your confirmation, and job alert choices.', duration: 'Until cleared' },
  { name: 'dr_visits, dr_install_snooze_until, pwa_installed, directrefer_nps_submitted', type: 'Local storage', purpose: 'Decide when to offer the app install or a feedback form, so that we do not ask twice.', duration: 'Until cleared' },
  { name: 'dr_no_track', type: 'Local storage', purpose: 'Set on an admin’s browser so that our own visits are not counted.', duration: 'Until cleared' },
  { name: 'dr_web_vitals', type: 'Local storage', purpose: 'Page speed measurements. They stay in your browser.', duration: 'Until cleared' },
  { name: 'dr_visit_id', type: 'Session storage', purpose: 'A random number for one visit, so that we can count visits and see which pages cause trouble. It is not linked to your name or account. Stored only if you accept.', duration: 'Until you close the tab' },
  { name: 'dr_request_draft', type: 'Session storage', purpose: 'A referral request you have started but not sent, so that it is not lost if the page reloads.', duration: 'Until you send it or close the tab' },
  { name: 'utm_params, page_visits, session_id', type: 'Session storage', purpose: 'The campaign link or site that brought you to our homepage, so that we know which links work.', duration: 'Until you close the tab' },
  { name: 'google_oauth_nonce, dr_impersonation, dr_version_ignore and other dr_* items', type: 'Session storage', purpose: 'Short-lived technical values, such as a security code for Google sign-in.', duration: 'Until you close the tab' },
]
