import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { vi } from 'vitest'

export interface RecordedRequest {
  url: string
  method: string
  headers: Record<string, string>
  config: InternalAxiosRequestConfig
}

export interface MockReply {
  status?: number
  data?: unknown
  headers?: Record<string, string>
  delayMs?: number
  networkError?: string
}

export type MockHandler = (request: RecordedRequest) => MockReply | Promise<MockReply>

let handler: MockHandler = () => ({ data: { code: 200, message: 'ok', data: null } })
const requests: RecordedRequest[] = []
let installed = false
let restoreSpy: (() => void) | null = null

function normalizeHeaders(config: InternalAxiosRequestConfig): Record<string, string> {
  const headers = config.headers as unknown
  const result: Record<string, string> = {}
  if (headers && typeof (headers as { toJSON?: () => unknown }).toJSON === 'function') {
    const json = (headers as { toJSON: () => Record<string, unknown> }).toJSON()
    for (const [key, value] of Object.entries(json)) result[key.toLowerCase()] = String(value)
    return result
  }
  if (headers && typeof headers === 'object') {
    for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
      result[key.toLowerCase()] = String(value)
    }
  }
  return result
}

function createAdapter() {
  return async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const recorded: RecordedRequest = {
      url: config.url ?? '',
      method: (config.method ?? 'get').toLowerCase(),
      headers: normalizeHeaders(config),
      config,
    }
    requests.push(recorded)
    const reply = await handler(recorded)
    if (reply.delayMs) await new Promise((resolve) => setTimeout(resolve, reply.delayMs))
    if (reply.networkError) {
      throw new AxiosError(reply.networkError, 'ERR_NETWORK', config, {})
    }
    const status = reply.status ?? 200
    const response: AxiosResponse = {
      data: reply.data,
      status,
      statusText: status >= 400 ? 'Error' : 'OK',
      headers: reply.headers ?? {},
      config,
      request: {},
    }
    if (status >= 200 && status < 300) return response
    throw new AxiosError(
      `Request failed with status code ${status}`,
      status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
      config,
      {},
      response
    )
  }
}

/** 用真实 axios 实例 + 自定义 adapter 拦截请求，保留拦截器/请求头行为。 */
export function installAxiosHarness() {
  if (installed) return
  installed = true
  const adapter = createAdapter()
  const realCreate = axios.create.bind(axios)
  const spy = vi.spyOn(axios, 'create').mockImplementation((config) => {
    const instance = realCreate(config as AxiosRequestConfig)
    instance.defaults.adapter = adapter
    return instance
  })
  restoreSpy = () => {
    spy.mockRestore()
    installed = false
  }
}

export function restoreAxiosHarness() {
  restoreSpy?.()
  restoreSpy = null
}

export function resetAxiosHarness() {
  requests.length = 0
  handler = () => ({ data: { code: 200, message: 'ok', data: null } })
}

export function setMockHandler(next: MockHandler) {
  handler = next
}

export function recordedRequests(): RecordedRequest[] {
  return requests
}

export function requestsTo(url: string): RecordedRequest[] {
  return requests.filter((request) => request.url === url)
}
