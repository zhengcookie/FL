import { beforeEach, describe, expect, it } from 'vitest'
import { consumeAuthTokenFromUrl, getToken, TOKEN_KEY } from './session'

describe('session token handoff', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.history.replaceState({}, '', '/admin/dashboard')
  })

  it('consumes auth_token from the URL and removes it', () => {
    window.history.replaceState({}, '', '/admin/dashboard?auth_token=handoff-token&tab=users')
    expect(consumeAuthTokenFromUrl()).toBe(true)
    expect(window.localStorage.getItem(TOKEN_KEY)).toBe('handoff-token')
    expect(window.location.search).toBe('?tab=users')
  })

  it('keeps an existing token when no handoff is present', () => {
    window.localStorage.setItem(TOKEN_KEY, 'existing')
    expect(consumeAuthTokenFromUrl()).toBe(false)
    expect(getToken()).toBe('existing')
  })
})
