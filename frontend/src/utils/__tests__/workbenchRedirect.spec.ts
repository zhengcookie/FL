import { describe, it, expect } from 'vitest'
import { legacyWorkbenchRedirect } from '../workbenchRedirect'

describe('legacyWorkbenchRedirect（旧工作台入口 → 新 workbench 主机同路径）', () => {
  it('管理端 /admin* → admin 主机；布局根映射到仪表盘', () => {
    expect(legacyWorkbenchRedirect('/admin')).toEqual({ target: 'admin', path: '/admin/dashboard' })
    expect(legacyWorkbenchRedirect('/admin/')).toEqual({ target: 'admin', path: '/admin/dashboard' })
    expect(legacyWorkbenchRedirect('/admin/forum-manage?tab=1#top')).toEqual({
      target: 'admin',
      path: '/admin/forum-manage?tab=1#top'
    })
  })

  it('招聘端 /recruit* → recruit 主机，保留子路径与查询串', () => {
    expect(legacyWorkbenchRedirect('/recruit')).toEqual({ target: 'recruit', path: '/recruit' })
    expect(legacyWorkbenchRedirect('/recruit/resumes/3?from=list')).toEqual({
      target: 'recruit',
      path: '/recruit/resumes/3?from=list'
    })
  })

  it('导师端 /training/tutor* 原样保留；旧 /tutor* 映射到 /training/tutor*', () => {
    expect(legacyWorkbenchRedirect('/training/tutor')).toEqual({ target: 'tutor', path: '/training/tutor' })
    expect(legacyWorkbenchRedirect('/training/tutor/course/7/chapters')).toEqual({
      target: 'tutor',
      path: '/training/tutor/course/7/chapters'
    })
    expect(legacyWorkbenchRedirect('/tutor')).toEqual({ target: 'tutor', path: '/training/tutor' })
    expect(legacyWorkbenchRedirect('/tutor/course/1?x=1#h')).toEqual({
      target: 'tutor',
      path: '/training/tutor/course/1?x=1#h'
    })
  })

  it('其余路径与相似前缀不误判', () => {
    expect(legacyWorkbenchRedirect('/training')).toBeNull()
    expect(legacyWorkbenchRedirect('/training/tutorx')).toBeNull()
    expect(legacyWorkbenchRedirect('/administrator')).toBeNull()
    expect(legacyWorkbenchRedirect('/recruiter')).toBeNull()
    expect(legacyWorkbenchRedirect('/tutorx')).toBeNull()
  })
})