import type { CourseDTO, CoursePageResult } from '@/api/generated/tutor'
import { unwrappedRequest } from '@/api/request'

export interface TutorCoursesListParams {
  page?: number
  page_size?: number
  keyword?: string
  category_id?: number | 'all' | 'legacy'
  credential_id?: number
  specialty_id?: number
  level_id?: number
}

export const tutorCoursesApi = {
  list(params: TutorCoursesListParams) {
    return unwrappedRequest.get<CoursePageResult>('/tutor/courses', { params })
  },
}

const DASHBOARD_PAGE_SIZE = 100
const DASHBOARD_MAX_PAGES = 5

export interface TutorDashboardBundle {
  courses: CourseDTO[]
  total: number
}

export async function fetchTutorDashboardCourses(): Promise<TutorDashboardBundle> {
  const all: CourseDTO[] = []
  let total = 0
  for (let page = 1; page <= DASHBOARD_MAX_PAGES; page += 1) {
    const res = await tutorCoursesApi.list({ page, page_size: DASHBOARD_PAGE_SIZE })
    const items = res.courses ?? []
    total = typeof res.total === 'number' ? res.total : Math.max(total, all.length + items.length)
    all.push(...items)
    const pages = typeof res.pages === 'number' ? res.pages : undefined
    if (items.length < DASHBOARD_PAGE_SIZE || all.length >= total || (pages !== undefined && page >= pages)) break
  }
  return { courses: all, total }
}
