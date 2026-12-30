import { describe, it, expect, vi, afterEach } from 'vitest'
import { getSubdomain, getRoleForSubdomain, getDefaultWorkspaceBySubdomain, buildSubdomainUrl, isSameSiteUrl } from '../subdomain'

function mockHostname(host: string) {
  Object.defineProperty(window, 'location', {
    value: new URL(`https://${host}/`),
    writable: true
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('getSubdomain', () => {
  it('recruit. 前缀解析为 recruit', () => {
    mockHostname('recruit.example.com')
    expect(getSubdomain()).toBe('recruit')
  })
  it('mentor. 解析为 tutor', () => {
    mockHostname('mentor.example.com')
    expect(getSubdomain()).toBe('tutor')
  })
  it('admin. 解析为 admin', () => {
    mockHostname('admin.example.com')
    expect(getSubdomain()).toBe('admin')
  })
})

describe('getRoleForSubdomain', () => {
  it('recruit 子域返回 recruiter', () => {
    mockHostname('recruit.example.com')
    expect(getRoleForSubdomain()).toBe('recruiter')
  })
  it('training 子域返回 hrwai_user', () => {
    mockHostname('training.example.com')
    expect(getRoleForSubdomain()).toBe('hrwai_user')
  })
})

describe('getDefaultWorkspaceBySubdomain', () => {
  it('AI 子域打开大厅', () => {
    mockHostname('ai.gdyidao.cn')
    expect(getSubdomain()).toBe('ai')
    expect(getDefaultWorkspaceBySubdomain()).toBe('/agents')
  })

  it('recruit 子域默认工作区为 /recruit', () => {
    mockHostname('recruit.example.com')
    expect(getDefaultWorkspaceBySubdomain()).toBe('/recruit')
  })
})

describe('buildSubdomainUrl', () => {
  it('后台跳转只使用 admin 子域名', () => {
    mockHostname('training.example.com')
    expect(buildSubdomainUrl('admin', '/admin')).toBe('https://admin.example.com/admin')
    mockHostname('manage.example.com')
    expect(getSubdomain()).toBe('main')
  })
  it('recruit 目标构建正确 URL', () => {
    mockHostname('training.example.com')
    const url = buildSubdomainUrl('recruit', '/recruit/resumes')
    expect(url).toContain('recruit.')
    expect(url).toContain('/recruit/resumes')
  })

  it('本地联调时三个工作台目标可用 VITE_WORKBENCH_*_URL 指向独立服务', () => {
    mockHostname('training.localhost')
    vi.stubEnv('VITE_WORKBENCH_ADMIN_URL', 'http://admin.localhost:5174/')
    vi.stubEnv('VITE_WORKBENCH_MENTOR_URL', 'http://mentor.localhost:5174')
    vi.stubEnv('VITE_WORKBENCH_RECRUIT_URL', 'http://recruit.localhost:5174')
    expect(buildSubdomainUrl('admin', '/admin/dashboard')).toBe('http://admin.localhost:5174/admin/dashboard')
    expect(buildSubdomainUrl('tutor', '/training/tutor')).toBe('http://mentor.localhost:5174/training/tutor')
    expect(buildSubdomainUrl('recruit', '/recruit')).toBe('http://recruit.localhost:5174/recruit')
  })
})

// 本站地址判定（外链中转口径）：判据是「会不会把读者带离本站」，不是「href 以 / 开头」。
// 后者是本仓曾出现的缺陷 —— 本站绝对地址被当成站外，点站内链接也弹「即将离开本站」。
describe('isSameSiteUrl', () => {
  it('本站域名族的绝对地址都算站内（含其它子域名与根域名）', () => {
    mockHostname('training.example.com')
    expect(isSameSiteUrl('https://training.example.com/forum/1')).toBe(true)
    expect(isSameSiteUrl('https://www.example.com/news')).toBe(true) // 门户站（独立 Nuxt 仓库，但仍是本站）
    expect(isSameSiteUrl('https://example.com/x')).toBe(true) // 根域名（nginx 301 到 www）
    expect(isSameSiteUrl('https://admin.example.com/admin/x')).toBe(true)
    expect(isSameSiteUrl('http://training.example.com/x')).toBe(true) // 协议不同也仍是本站
  })

  it('相对地址 / 锚点 / 协议相对地址都算站内（同源，不会把读者带离本站）', () => {
    mockHostname('training.example.com')
    expect(isSameSiteUrl('/training/courses')).toBe(true)
    expect(isSameSiteUrl('#reply-3')).toBe(true)
    expect(isSameSiteUrl('foo/bar')).toBe(true)
    expect(isSameSiteUrl('?page=2')).toBe(true)
    expect(isSameSiteUrl('//training.example.com/x')).toBe(true)
  })

  it('外站一律不算站内（含后缀相似的仿冒域名）', () => {
    mockHostname('training.example.com')
    expect(isSameSiteUrl('https://other.example.org/x')).toBe(false)
    expect(isSameSiteUrl('https://example.com.evil.net/x')).toBe(false) // 后缀相似但不是本站域名族
    expect(isSameSiteUrl('https://notexample.com/x')).toBe(false)
    expect(isSameSiteUrl('https://training.example.com.evil.net/x')).toBe(false)
  })

  it('无主机名的协议不算站内（mailto: / tel: / 伪协议交给调用方另行分类）', () => {
    mockHostname('training.example.com')
    expect(isSameSiteUrl('mailto:a@b.com')).toBe(false)
    expect(isSameSiteUrl('tel:123456')).toBe(false)
    expect(isSameSiteUrl('javascript:alert(1)')).toBe(false)
    expect(isSameSiteUrl('')).toBe(false)
    expect(isSameSiteUrl('   ')).toBe(false)
  })

  it('IP 直连模式：同一 IP 与其相对地址算站内，别的地址仍算站外', () => {
    mockHostname('192.168.1.10')
    expect(isSameSiteUrl('http://192.168.1.10/training/forum/1')).toBe(true)
    expect(isSameSiteUrl('/training/courses')).toBe(true)
    expect(isSameSiteUrl('https://example.com/x')).toBe(false)
  })

  it('开发环境 *.localhost 视为本站（与 getRootDomain 的口径一致）', () => {
    mockHostname('training.localhost')
    expect(isSameSiteUrl('http://localhost:5173/training/courses')).toBe(true)
    expect(isSameSiteUrl('https://example.com/x')).toBe(false)
  })
})
