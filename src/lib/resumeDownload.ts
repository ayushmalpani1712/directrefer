export type ResumeDownloadAction = 'none' | 'open' | 'missing'

export function resumeDownloadAction(file: { name: string; url?: string } | undefined | null): ResumeDownloadAction {
  if (!file) return 'none'
  return file.url?.trim() ? 'open' : 'missing'
}
