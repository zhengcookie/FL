import { createHttpClient } from '@/api/client'

const base = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/api$/, '') + '/api/valuation'

const client = createHttpClient({
  baseURL: base,
  withCredentials: true,
  successCodes: [200, 202],
})

export default client
