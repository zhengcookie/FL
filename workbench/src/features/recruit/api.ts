import { unwrappedRequest } from '@/api/request'
import type { RecruitResumeListParams, RecruitResumeListResp } from '@/api/recruit'

// 简历库筛选入参：后端同时支持 experience_min（>=）与 experience_years（=），
// workbench 现有包装未声明 experience_min，故在本目录补一个局部请求函数（路径用字面量）。
export interface RecruitResumeQueryParams extends RecruitResumeListParams {
  experience_min?: number
}

export const recruitKeys = {
  dashboard: ['recruit', 'dashboard'] as const,
  jobs: ['recruit', 'jobs'] as const,
  applications: (jobId: number) => ['recruit', 'applications', jobId] as const,
  resumes: ['recruit', 'resumes'] as const,
  requests: ['recruit', 'requests'] as const,
  resume: (id: string) => ['recruit', 'resume', id] as const,
  contact: (userId: number | string) => ['recruit', 'contact', String(userId)] as const,
  applicationDetails: ['recruit', 'application-detail'] as const,
  applicationDetail: (id: number) => ['recruit', 'application-detail', id] as const,
  resumePdf: (userId: number | string) => ['recruit', 'resume-pdf', String(userId)] as const,
}

export function listRecruitResumes(params: RecruitResumeQueryParams) {
  return unwrappedRequest.get<RecruitResumeListResp>('/recruit/resumes', { params })
}

/** 认证简历 PDF：走统一的鉴权请求壳（带 Authorization，401 自动刷新）。 */
export function fetchResumePdfBlob(studentUserId: number | string, signal?: AbortSignal) {
  return unwrappedRequest.get<Blob>(`/recruit/resumes/${studentUserId}/pdf`, {
    responseType: 'blob',
    signal,
  })
}
