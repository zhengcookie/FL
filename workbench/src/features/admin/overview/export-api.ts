// 统计分析页的数据导出（旧 /admin/export/:kind），局部包装以保持端点知识在本目录内。
import { unwrappedRequest } from '@/api/request'
import { downloadBlob, filenameFromDisposition } from '@/lib/download'

export type ExportKind = 'students' | 'questions' | 'evaluations'

const FALLBACK_NAMES: Record<ExportKind, string> = {
  students: '学员名单.csv',
  questions: '题库.csv',
  evaluations: '评估记录.csv',
}

export async function downloadExport(kind: ExportKind): Promise<void> {
  const res = await unwrappedRequest.get<Blob>(`/admin/export/${kind}`, {
    responseType: 'blob',
    raw: true,
  })
  const filename = filenameFromDisposition(res.headers['content-disposition'], FALLBACK_NAMES[kind])
  downloadBlob(res.data, filename)
}