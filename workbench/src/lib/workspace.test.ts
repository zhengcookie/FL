import { describe, expect, it } from 'vitest'
import { resolveTargetFromPath, resolveWorkspaceFromHost, sanitizeRedirect, isPathInWorkspace } from './workspace'

describe('workspace resolution', () => {
  it('maps the three known subdomains', () => {
    expect(resolveWorkspaceFromHost('admin.gdyidao.cn')).toBe('admin')
    expect(resolveWorkspaceFromHost('mentor.gdyidao.cn')).toBe('tutor')
    expect(resolveWorkspaceFromHost('recruit.gdyidao.cn')).toBe('recruit')
    expect(resolveWorkspaceFromHost('training.gdyidao.cn')).toBeNull()
  })

  it('recognises workspace path prefixes', () => {
    expect(resolveTargetFromPath('/admin/users')).toBe('admin')
    expect(resolveTargetFromPath('/training/tutor/courses')).toBe('tutor')
    expect(resolveTargetFromPath('/tutor/courses')).toBe('tutor')
    expect(resolveTargetFromPath('/recruit/jobs')).toBe('recruit')
    expect(resolveTargetFromPath('/training/course/1')).toBe('training')
    expect(resolveTargetFromPath('/agents')).toBe('ai')
    expect(resolveTargetFromPath('/login')).toBeNull()
  })
})

describe('safe redirects', () => {
  it('keeps same-workspace paths and rejects cross-workspace or absolute URLs', () => {
    expect(sanitizeRedirect('admin', '/admin/users?page=2')).toBe('/admin/users?page=2')
    expect(sanitizeRedirect('admin', '/recruit/jobs')).toBeNull()
    expect(sanitizeRedirect('admin', 'https://evil.example/admin')).toBeNull()
    expect(sanitizeRedirect('admin', '//evil.example/admin')).toBeNull()
    expect(sanitizeRedirect('tutor', '/training/tutor/courses')).toBe('/training/tutor/courses')
  })

  it('accepts path membership only for the workspace prefix', () => {
    expect(isPathInWorkspace('admin', '/admin/roles')).toBe(true)
    expect(isPathInWorkspace('admin', '/administer')).toBe(false)
    expect(isPathInWorkspace('recruit', '/recruit')).toBe(true)
  })
})
