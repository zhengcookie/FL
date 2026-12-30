import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  installAxiosHarness,
  recordedRequests,
  requestsTo,
  resetAxiosHarness,
  restoreAxiosHarness,
  setMockHandler,
} from '@/test/axios-harness'

let createHttpClient: typeof import('./client')['createHttpClient']
let apiErrorMessage: typeof import('./client')['apiErrorMessage']

function ok(data: unknown) {
  return { data: { code: 200, message: 'ok', data } }
}

function makeClient(onUnauthorized?: () => void) {
  return createHttpClient({ baseURL: '/api', withCredentials: true, onUnauthorized })
}

beforeAll(async () => {
  installAxiosHarness()
  const mod = await import('./client')
  createHttpClient = mod.createHttpClient
  apiErrorMessage = mod.apiErrorMessage
})

afterAll(() => {
  restoreAxiosHarness()
})

beforeEach(() => {
  window.localStorage.clear()
  resetAxiosHarness()
})

describe('workbench api client contracts', () => {
  it('injects the bearer token and unwraps the {code,message,data} envelope', async () => {
    window.localStorage.setItem('token', 'access-1')
    setMockHandler((request) => {
      expect(request.headers.authorization).toBe('Bearer access-1')
      return ok({ id: 7 })
    })

    await expect(makeClient().get('/protected')).resolves.toEqual({ id: 7 })
  })

  it('does not send an Authorization header when no token is stored', async () => {
    setMockHandler((request) => {
      expect(request.headers.authorization).toBeUndefined()
      return ok('plain-data')
    })

    await expect(makeClient().get('/public')).resolves.toBe('plain-data')
  })

  it('rejects a business error envelope with its message and code', async () => {
    setMockHandler(() => ({ data: { code: 4001, message: '参数错误', data: null } }))

    const error = await makeClient().get('/bad').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('参数错误')
    expect((error as Error & { status?: number }).status).toBe(4001)
    expect(apiErrorMessage(error)).toBe('参数错误')
  })

  it('rejects an HTTP error with the backend message', async () => {
    setMockHandler(() => ({
      status: 400,
      data: { code: 400, message: '后端校验失败', data: null },
    }))

    const error = await makeClient().get('/bad').catch((caught: unknown) => caught)
    expect(apiErrorMessage(error)).toBe('后端校验失败')
  })

  it('refreshes once with the expired access as family clue, then retries the original request', async () => {
    window.localStorage.setItem('token', 'expired-access')
    setMockHandler((request) => {
      if (request.url === '/auth/refresh') {
        expect(request.method).toBe('post')
        expect(request.headers.authorization).toBe('Bearer expired-access')
        return ok({ token: 'fresh-access' })
      }
      if (request.url === '/protected') {
        if (request.headers.authorization === 'Bearer fresh-access') return ok({ value: 42 })
        return { status: 401, data: { code: 401, message: 'unauthorized', data: null } }
      }
      throw new Error(`unexpected request: ${request.url}`)
    })

    await expect(makeClient().get('/protected')).resolves.toEqual({ value: 42 })
    expect(recordedRequests().map((request) => request.url)).toEqual(['/protected', '/auth/refresh', '/protected'])
    expect(requestsTo('/protected')[1]?.headers.authorization).toBe('Bearer fresh-access')
    expect(window.localStorage.getItem('token')).toBe('fresh-access')
  })

  it('deduplicates concurrent 401 refresh into a single /auth/refresh call', async () => {
    window.localStorage.setItem('token', 'old-access')
    let refreshCount = 0
    setMockHandler(async (request) => {
      if (request.url === '/auth/refresh') {
        refreshCount += 1
        await new Promise((resolve) => setTimeout(resolve, 25))
        return ok({ token: 'new-access' })
      }
      if (request.url === '/protected') {
        if (request.headers.authorization === 'Bearer new-access') return ok('ok')
        return { status: 401, data: { code: 401, message: 'unauthorized', data: null } }
      }
      throw new Error(`unexpected request: ${request.url}`)
    })

    const client = makeClient()
    await expect(Promise.all([client.get('/protected'), client.get('/protected')])).resolves.toEqual(['ok', 'ok'])
    expect(refreshCount).toBe(1)
    expect(requestsTo('/auth/refresh')).toHaveLength(1)
    expect(requestsTo('/protected')).toHaveLength(4)
  })

  it('clears the local session and dispatches workbench:session-expired when refresh fails', async () => {
    window.localStorage.setItem('token', 'dead-access')
    window.localStorage.setItem('refresh_token', 'legacy-refresh')
    window.localStorage.setItem('userInfo', '{}')
    const events: Event[] = []
    const listener = (event: Event) => events.push(event)
    window.addEventListener('workbench:session-expired', listener)
    setMockHandler((request) => {
      if (request.url === '/auth/refresh') {
        return { status: 401, data: { code: 401, message: 'refresh failed', data: null } }
      }
      return { status: 401, data: { code: 401, message: 'unauthorized', data: null } }
    })

    try {
      await expect(makeClient().get('/protected')).rejects.toMatchObject({ response: { status: 401 } })
      expect(window.localStorage.getItem('token')).toBeNull()
      expect(window.localStorage.getItem('refresh_token')).toBeNull()
      expect(window.localStorage.getItem('userInfo')).toBeNull()
      expect(events).toHaveLength(1)
      expect(requestsTo('/auth/refresh')).toHaveLength(1)
    } finally {
      window.removeEventListener('workbench:session-expired', listener)
    }
  })

  it('does not refresh or expire the session when login/register endpoints return 401', async () => {
    const endpoints = [
      '/auth/admin-login',
      '/auth/login',
      '/auth/register',
      '/auth/email/register',
      '/auth/phone/register',
    ]
    const events: Event[] = []
    const listener = (event: Event) => events.push(event)
    window.addEventListener('workbench:session-expired', listener)

    try {
      for (const endpoint of endpoints) {
        resetAxiosHarness()
        window.localStorage.setItem('token', 'existing-access')
        setMockHandler(() => ({ status: 401, data: { code: 401, message: 'bad credentials', data: null } }))
        const client = makeClient()
        await expect(client.post(endpoint, { username: 'u', password: 'p' })).rejects.toMatchObject({
          response: { status: 401 },
        })
        expect(requestsTo('/auth/refresh')).toHaveLength(0)
        expect(window.localStorage.getItem('token')).toBe('existing-access')
      }
      expect(events).toHaveLength(0)
    } finally {
      window.removeEventListener('workbench:session-expired', listener)
    }
  })

  it('returns Blob responses without unwrapping the envelope', async () => {
    const blob = new Blob(['hello'])
    setMockHandler((request) => {
      expect(request.config.responseType).toBe('blob')
      return { data: blob, headers: { 'content-disposition': 'attachment; filename="a.txt"' } }
    })

    const result = await makeClient().get('/download', { responseType: 'blob' })
    expect(result).toBe(blob)
    await expect(result.text()).resolves.toBe('hello')

    const raw = await makeClient().get('/download', { responseType: 'blob', raw: true })
    expect(raw.data).toBe(blob)
    expect(raw.headers['content-disposition']).toContain('a.txt')
  })
})
