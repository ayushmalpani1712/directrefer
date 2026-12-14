export const CHAT_FILE_MAX_BYTES = 10 * 1024 * 1024

export const CHAT_FILE_EXTENSIONS = ['pdf', 'doc', 'docx', 'txt', 'csv', 'xlsx', 'xls', 'png', 'jpg', 'jpeg', 'gif', 'webp'] as const

export const CHAT_FILE_ACCEPT = CHAT_FILE_EXTENSIONS.map((e) => `.${e}`).join(',')

export function validateChatFile(file: File): string | null {
  if (file.size === 0) return 'This file is empty.'
  if (file.size > CHAT_FILE_MAX_BYTES) return 'Files can be up to 10 MB.'
  const dot = file.name.lastIndexOf('.')
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : ''
  if (!(CHAT_FILE_EXTENSIONS as readonly string[]).includes(ext)) {
    return 'This file type isn’t supported. Send a PDF, Word, Excel, text or image file.'
  }
  return null
}
