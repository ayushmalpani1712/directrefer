export function releasePrerender(doc: Document = document, maxWaitMs = 6000): void {
  const pre = doc.getElementById('prerender')
  const root = doc.getElementById('root')
  if (!pre || !root) return
  if (doc.documentElement.classList.contains('no-prerender')) {
    pre.remove()
    return
  }
  const ready = () => Boolean(root.querySelector('h1')) && !root.querySelector('[aria-busy="true"]')
  const finish = () => {
    observer.disconnect()
    clearTimeout(timer)
    pre.remove()
  }
  const observer = new MutationObserver(() => { if (ready()) finish() })
  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy'] })
  const timer = setTimeout(finish, maxWaitMs)
}
