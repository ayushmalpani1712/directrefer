export function routeKey(pathname: string): 'login' | 'app' {
  return /^\/login\/?$/.test(pathname) ? 'login' : 'app'
}

export function markRoute(pathname: string, el: HTMLElement = document.documentElement): void {
  el.dataset.route = routeKey(pathname)
}
