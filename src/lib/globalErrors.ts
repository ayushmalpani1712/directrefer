export function createGlobalErrorReporter(send: (message: string, stack?: string) => void, limit = 10) {
  const seen = new Set<string>()
  return (message: string, stack?: string) => {
    const text = message.slice(0, 500)
    if (seen.size >= limit || seen.has(text)) return
    seen.add(text)
    send(text, stack?.slice(0, 4000))
  }
}
