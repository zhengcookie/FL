import { createHttpClient } from './client'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api'

export const unwrappedRequest = createHttpClient({
  baseURL: API_BASE,
  withCredentials: true,
  successCodes: [200, 201],
})

export type { ApiResponse } from './client'
