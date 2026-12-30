import { describe, expect, it } from 'vitest'
import { PAGES, findPageByPath, resolveLandingPath } from './pages'

describe('page manifest', () => {
  it('has unique ids and paths', () => {
    expect(new Set(PAGES.map((page) => page.id)).size).toBe(PAGES.length)
    expect(new Set(PAGES.map((page) => page.path)).size).toBe(PAGES.length)
  })

  it('matches dynamic chapter and resume paths', () => {
    expect(findPageByPath('/training/tutor/course/12/chapter/34')?.id).toBe('TutorChapterEdit')
    expect(findPageByPath('/recruit/resumes/9')?.id).toBe('RecruitResumeDetail')
    expect(findPageByPath('/recruit/jobs/9/applications')?.id).toBe('RecruitApplicationList')
  })

  it('resolves the first accessible landing page', () => {
    expect(resolveLandingPath('admin', 'admin', ['admin.access'])).toBe('/admin/dashboard')
    expect(resolveLandingPath('admin', 'admin', ['audit.read'])).toBe('/admin/audit-logs')
    expect(resolveLandingPath('admin', 'admin', [])).toBe('/admin/no-access')
    expect(resolveLandingPath('tutor', 'tutor', [])).toBe('/training/tutor/no-access')
    expect(resolveLandingPath('recruit', 'recruiter', ['recruit.access'])).toBe('/recruit')
  })
})
