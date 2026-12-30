// Workbench HTTP client.
// Keeps the existing auth contract: Bearer access token, httpOnly refresh cookie,
// single-flight refresh with a family clue, and no refresh token in JS storage.
import axios from 'axios'
import type { AxiosError, AxiosRequestConfig, AxiosInstance, AxiosResponse } from 'axios'
import { clearLocalSession, getToken, setToken } from '@/lib/session'
import type { RefreshResultDTO } from './generated/auth'

export type ApiErrorKind =
  | 'network' | 'timeout' | 'server' | 'auth' | 'forbidden' | 'notfound' | 'business'

export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T
}

export interface RawBlobResponse<T = Blob> {
  data: T
  headers: Record<string, string | string[] | undefined>
}

export type UnwrappedRequest = {
  get<T = unknown>(url: string, config: AxiosRequestConfig & { responseType: 'blob'; raw: true }): Promise<RawBlobResponse<T>>
  get(url: string, config: AxiosRequestConfig & { responseType: 'blob' }): Promise<Blob>
  get(url: string, config: AxiosRequestConfig & { responseType: 'arraybuffer' }): Promise<ArrayBuffer>
  get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T>
  post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  patch<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T>
  request<T = unknown>(config: AxiosRequestConfig): Promise<T>
  defaults: typeof axios.defaults
  interceptors: AxiosInstance['interceptors']
}

export interface HttpClientOptions {
  baseURL: string
  withCredentials?: boolean
  successCodes?: number[]
  onUnauthorized?: () => void
}

export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api'

function hasLocalSession(): boolean {
  return Boolean(getToken())
}

function isRefreshEndpoint(url: string): boolean {
  return url.includes('/auth/refresh')
}

function isAuthSubmission(url: string): boolean {
  return /\/auth\/(?:admin-login|tutor-login|recruiter-login|login|register|email\/|phone\/)/.test(url)
}

// The refresh cookie lives on the auth family path. The request goes to the same API
// base as the app, and the family clue is the (possibly expired) access token.
const refreshHttp = axios.create({ baseURL: API_BASE, timeout: 30000, withCredentials: true })
let refreshPromise: Promise<boolean> | null = null

function familyClueHeaders(): Record<string, string> {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export function tryRefreshTokens(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = refreshHttp
      .post<{ data: RefreshResultDTO }>('/auth/refresh', {}, { headers: familyClueHeaders() })
      .then((res) => {
        const data = res.data?.data
        if (data?.token) {
          setToken(data.token)
          return true
        }
        return false
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export function isAccessTokenExpired(token: string): boolean {
  try {
    const payload = token.split('.')[1]
    if (!payload) return true
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: unknown }
    return typeof json.exp !== 'number' || json.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

export async function getValidAccessToken(): Promise<string | null> {
  const token = getToken()
  if (token && !isAccessTokenExpired(token)) return token
  const refreshed = await tryRefreshTokens()
  return refreshed ? getToken() : null
}

export function classifyApiError(error: unknown): ApiErrorKind {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || /timeout of \d+ ms exceeded/i.test(error.message || '')) return 'timeout'
    const status = error.response?.status
    if (status === 401) return 'auth'
    if (status === 403) return 'forbidden'
    if (status === 404) return 'notfound'
    if (status && status >= 500) return 'server'
    if (status && status >= 400) return 'business'
    return 'network'
  }
  if (error instanceof Error && 'status' in error) {
    const status = (error as Error & { status?: number }).status
    if (status === 401) return 'auth'
    if (status === 403) return 'forbidden'
    if (status === 404) return 'notfound'
    if (status && status >= 500) return 'server'
  }
  return 'business'
}

export function apiErrorMessage(error: unknown, fallback = '请求失败，请稍后重试'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown } | undefined
    if (typeof data?.message === 'string' && data.message) return data.message
    if (error.code === 'ECONNABORTED') return '请求超时，请检查网络或稍后重试'
    if (!error.response) return '网络连接失败，请检查网络后重试'
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export function apiErrorStatus(error: unknown): number | undefined {
  if (axios.isAxiosError(error)) return error.response?.status
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status?: unknown }).status
    return typeof status === 'number' ? status : undefined
  }
  return undefined
}

function markError(error: AxiosError): ApiErrorKind {
  const kind = classifyApiError(error)
  ;(error as AxiosError & { kind?: ApiErrorKind }).kind = kind
  return kind
}

function notifyUnauthorized(options: HttpClientOptions): void {
  if (options.onUnauthorized) {
    options.onUnauthorized()
    return
  }
  clearLocalSession()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('workbench:session-expired'))
  }
}

export function createHttpClient<O extends HttpClientOptions>(opts: O): UnwrappedRequest {
  const successCodes = opts.successCodes ?? [200, 201]
  const client = axios.create({
    baseURL: opts.baseURL,
    timeout: 30000,
    ...(opts.withCredentials ? { withCredentials: true } : {}),
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })

  client.interceptors.request.use((config) => {
    const token = getToken()
    if (token) {
      if (config.headers && typeof (config.headers as { set?: unknown }).set === 'function') {
        ;(config.headers as { set: (name: string, value: string) => void }).set('Authorization', `Bearer ${token}`)
      } else {
        config.headers = { ...(config.headers ?? {}), Authorization: `Bearer ${token}` } as typeof config.headers
      }
    }
    return config
  })

  const instance = client as unknown as UnwrappedRequest
  instance.defaults = client.defaults
  instance.interceptors = client.interceptors

  const request = async <T>(config: AxiosRequestConfig & { _retry?: boolean }): Promise<T> => {
    try {
      const response = await client.request<unknown, AxiosResponse<unknown>>(config)
      const rawConfig = response.config as AxiosRequestConfig & { raw?: boolean }
      if (response.config.responseType === 'blob' || response.config.responseType === 'arraybuffer') {
        if (rawConfig.raw) return { data: response.data, headers: response.headers as Record<string, string | string[] | undefined> } as T
        return response.data as T
      }
      const body = response.data as unknown
      if (body && typeof body === 'object' && 'code' in body) {
        const envelope = body as ApiResponse<unknown>
        if (successCodes.includes(envelope.code)) return envelope.data as T
        const error = new Error(envelope.message || '请求失败') as Error & { status?: number; code?: number }
        error.status = envelope.code
        error.code = envelope.code
        throw error
      }
      return body as T
    } catch (caught) {
      const error = caught as AxiosError
      if (axios.isAxiosError(error)) {
        markError(error)
        const status = error.response?.status
        const url = error.config?.url || ''
        if (error.code === 'ERR_CANCELED') throw error
        if (status === 401) {
          const cfg = (error.config ?? {}) as AxiosRequestConfig & { _retry?: boolean }
          if (!isRefreshEndpoint(url) && !isAuthSubmission(url) && !cfg._retry && hasLocalSession()) {
            const refreshed = await tryRefreshTokens()
            if (refreshed) {
              cfg._retry = true
              return request<T>(cfg)
            }
          }
          if (!isAuthSubmission(url)) {
            notifyUnauthorized(opts)
          }
        }
      }
      throw caught
    }
  }

  const wrapper = {
    get: (url: string, config?: AxiosRequestConfig) => request({ ...config, url, method: 'GET' }),
    post: (url: string, data?: unknown, config?: AxiosRequestConfig) => request({ ...config, url, method: 'POST', data }),
    put: (url: string, data?: unknown, config?: AxiosRequestConfig) => request({ ...config, url, method: 'PUT', data }),
    patch: (url: string, data?: unknown, config?: AxiosRequestConfig) => request({ ...config, url, method: 'PATCH', data }),
    delete: (url: string, config?: AxiosRequestConfig) => request({ ...config, url, method: 'DELETE' }),
    request,
    defaults: client.defaults,
    interceptors: client.interceptors,
  }
  return wrapper as unknown as UnwrappedRequest
}
