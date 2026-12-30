import { createHttpClient } from './client'

const vditorClient = createHttpClient({
  baseURL: '',
  withCredentials: true,
  successCodes: [0],
})

interface VditorUploadResponse {
  errFiles?: string[]
  succMap?: Record<string, string>
}

export function tutorImageUploadUrl(chapterId?: number | string): string {
  const base = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api'
  const query = chapterId ? '?chapter_id=' + encodeURIComponent(String(chapterId)) : ''
  return base + '/tutor/upload-image' + query
}

export async function uploadTutorImage(chapterId: number | string | undefined, file: File): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  const data = await vditorClient.post<VditorUploadResponse>(tutorImageUploadUrl(chapterId), form, {
    timeout: 120000,
  })
  const url = data?.succMap ? Object.values(data.succMap)[0] : undefined
  if (!url) throw new Error(data?.errFiles?.[0] ? '图片上传失败：' + data.errFiles[0] : '图片上传失败')
  return url
}
