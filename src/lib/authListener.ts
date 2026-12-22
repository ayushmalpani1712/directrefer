export function afterAuthLock(work: () => Promise<void>, onError: (error: unknown) => void = (error) => console.error('Auth follow-up failed:', error)): void {
  setTimeout(() => {
    work().catch(onError)
  }, 0)
}
