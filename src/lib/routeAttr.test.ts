import { describe, it, expect } from 'vitest'
import { routeKey, markRoute } from './routeAttr'

describe('routeKey', () => {
  it('marks the sign-in page only', () => {
    expect(routeKey('/login')).toBe('login')
    expect(routeKey('/login/')).toBe('login')
    expect(routeKey('/')).toBe('app')
    expect(routeKey('/login-help')).toBe('app')
  })
})

describe('markRoute', () => {
  it('writes the key on the root element', () => {
    const el = document.createElement('html')
    markRoute('/login', el)
    expect(el.dataset.route).toBe('login')
    markRoute('/dashboard', el)
    expect(el.dataset.route).toBe('app')
  })
})
