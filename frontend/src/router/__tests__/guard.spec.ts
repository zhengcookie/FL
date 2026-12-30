// 全局守卫纯函数决策管线单测（#618 / spec #601）。
// 覆盖矩阵：工作区（training/tutor/valuation/recruit/manage/auth/未声明 404）× 角色
// （hrwai_user/tutor/admin/recruiter/未知）× 登录态（未登录/token 失效/已登录）×
// 无证件 onboarding 预筛（unloaded/none/present/error）× IP 直连旁路。
// prior art：authRedirect.spec.ts 的纯函数矩阵式用例。
import { describe, it, expect } from 'vitest'
import {
  resolveGuardDecision,
  resolveTargetSubdomain,
  workspaceOf,
  WORKSPACE_SUBDOMAIN,
  subdomainRoleStep,
  type GuardInput,
  type GuardState
} from '../guard'

// ===== 构造器 =====

function input(overrides: Partial<GuardInput> = {}): GuardInput {
  return {
    path: '/training',
    fullPath: '/training',
    name: 'StudentDashboard',
    meta: { requiresAuth: true, role: 'hrwai_user', workspace: 'training' },
    matched: [{ requiresAuth: true, role: 'hrwai_user', workspace: 'training' }],
    ...overrides
  }
}

function state(overrides: Partial<GuardState> = {}): GuardState {
  return {
    isLoggedIn: true,
    role: 'hrwai_user',
    hasValidToken: true,
    subdomain: 'training',
    ipDirect: false,
    // 运行时能力集（#1618 段1）：静态角色的用例留空 —— 它们的可达面由生成的能力表回答。
    // 落定标志的缺省是**生产形状**（#1645）：动态角色的第一次导航时它还是 false，
    // 要判「装载后能看到什么」的用例显式用 settled(...) 声明这一点。
    capabilities: [],
    capabilitiesSettled: false,
    ...overrides
  }
}

/** 已装载的能力集：管理端能力判定的用例都发生在装载**落定之后**（#1645）。 */
function settled(capabilities: string[]): Pick<GuardState, 'capabilities' | 'capabilitiesSettled'> {
  return { capabilities, capabilitiesSettled: true }
}

// ===== workspace 声明 → 子域名派生 =====

describe('workspaceOf / resolveTargetSubdomain（声明读法与派生）', () => {
  it('已声明路由读 meta.workspace', () => {
    expect(workspaceOf(input())).toBe('training')
    expect(workspaceOf(input({ meta: { workspace: 'ai' } }))).toBe('ai')
  })

  it('未声明路由（404）返回 undefined', () => {
    expect(workspaceOf(input({ meta: {}, matched: [] }))).toBeUndefined()
  })

  it.each([
    ['training', 'training'],
    ['ai', 'ai']
  ] as const)('WORKSPACE_SUBDOMAIN[%s] === %s', (ws, sub) => {
    expect(WORKSPACE_SUBDOMAIN[ws]).toBe(sub)
  })

  it('auth 工作区无单一目标子域名 → main（由 subdomainBoundaryStep 特判）', () => {
    expect(resolveTargetSubdomain(input({ meta: { workspace: 'auth' } }))).toBe('main')
  })

  it('主路径按 AI 工作区声明归属', () => {
    expect(
      resolveTargetSubdomain(input({ meta: { workspace: 'ai' }, path: '/agents/general' }))
    ).toBe('ai')
  })

  it('未声明路径（404）走前缀表兜底：/training/unknown → training；未知前缀 → main', () => {
    expect(
      resolveTargetSubdomain(input({ meta: {}, matched: [], path: '/training/unknown' }))
    ).toBe('training')
    expect(
      resolveTargetSubdomain(input({ meta: {}, matched: [], path: '/agents/x' }))
    ).toBe('ai')
    expect(resolveTargetSubdomain(input({ meta: {}, matched: [], path: '/foo' }))).toBe('main')
  })
})

// ===== 步骤 1：子域边界（IP 直连旁路） =====

describe('subdomainBoundaryStep', () => {
  it('IP 直连旁路：整段跳过（跨工作区目标也不跳）', () => {
    expect(
      resolveGuardDecision(input({ meta: { workspace: 'ai' }, path: '/agents/general' }), state({ ipDirect: true, subdomain: 'training' }))
    ).toEqual({ action: 'allow' })
  })

  it('主体系认证页在 main 子域名 → 整页跳 training（主域名不再承载登录）', () => {
    const d = resolveGuardDecision(
      input({ meta: { workspace: 'auth' }, path: '/login', fullPath: '/login?x=1' }),
      state({ subdomain: 'main', isLoggedIn: false, hasValidToken: false, role: '' })
    )
    expect(d).toEqual({ action: 'external', target: 'training', path: '/login?x=1' })
  })

  it('主体系认证页在功能子域名（training/tutor/admin/recruit）自留 → 放行', () => {
    for (const sub of ['training', 'tutor', 'admin', 'recruit'] as const) {
      expect(
        resolveGuardDecision(
          input({ meta: { workspace: 'auth' }, path: '/login', matched: [{ workspace: 'auth' }] }),
          state({ subdomain: sub, isLoggedIn: false, hasValidToken: false, role: '' })
        )
      ).toEqual({ action: 'allow' })
    }
  })

  it('已声明工作区与当前子域名一致 → 放行', () => {
    expect(resolveGuardDecision(input(), state({ subdomain: 'training' }))).toEqual({ action: 'allow' })
  })

  it('已声明工作区跨子域名 → 整页跳转（带 fullPath 交接）', () => {
    const d = resolveGuardDecision(
      input({ meta: { workspace: 'ai' }, path: '/agents/general', fullPath: '/agents/general' }),
      state({ subdomain: 'training' })
    )
    expect(d).toEqual({ action: 'external', target: 'ai', path: '/agents/general' })
  })

  it('未声明旧管理端路径由前缀表兜底：training 子域名访问 /admin/dashboard → 跳 admin', () => {
    const d = resolveGuardDecision(
      input({ meta: {}, matched: [], path: '/admin/dashboard', fullPath: '/admin/dashboard', name: undefined }),
      state({ subdomain: 'training', role: 'admin' })
    )
    expect(d).toEqual({ action: 'external', target: 'admin', path: '/admin/dashboard' })
  })

  it('未声明路径（404）兜底：非 main 子域名访问未知前缀 → 留在当前子域名默认工作区', () => {
    const d = resolveGuardDecision(
      input({ meta: {}, matched: [], path: '/foo', name: undefined }),
      state({ subdomain: 'training' })
    )
    expect(d).toEqual({ action: 'workspace-home' })
  })

  it('未声明路径（404）兜底：main 子域名访问未知前缀 → 后续步骤放行', () => {
    expect(
      resolveGuardDecision(
        input({ meta: {}, matched: [], path: '/foo', name: undefined }),
        state({ subdomain: 'main' })
      )
    ).toEqual({ action: 'allow' })
  })

  it('未声明但前缀表命中（404 挂在工作区前缀下）→ 按前缀子域名整页跳转', () => {
    const d = resolveGuardDecision(
      input({ meta: {}, matched: [], path: '/training/unknown', fullPath: '/training/unknown', name: undefined }),
      state({ subdomain: 'recruit' })
    )
    expect(d).toEqual({ action: 'external', target: 'training', path: '/training/unknown' })
  })
})

// ===== 步骤 2：已登录访问认证页 =====

describe('authPageStep', () => {
  it('未登录 / 无角色 → 不干预（认证页公开，无 requiresAuth）', () => {
    expect(
      resolveGuardDecision(
        input({ meta: { workspace: 'auth' }, path: '/login', matched: [{ workspace: 'auth' }] }),
        state({ subdomain: 'training', isLoggedIn: false, hasValidToken: false, role: '' })
      )
    ).toEqual({ action: 'allow' })
  })

  it('已登录访问主体系认证页 → 回当前子域名默认工作区', () => {
    const d = resolveGuardDecision(
      input({ meta: { workspace: 'auth' }, path: '/login' }),
      state({ subdomain: 'training', role: 'admin' })
    )
    expect(d).toEqual({ action: 'workspace-home' })
  })

  it('已登录访问业务页（非认证页）→ 不干预', () => {
    expect(resolveGuardDecision(input(), state())).toEqual({ action: 'allow' })
  })

  it.each(['Login', 'Register'])('师管仅能通过带合法课程回跳的 %s 切换学员身份', name => {
    const authTarget = {
      name,
      path: name === 'Login' ? '/login' : '/register',
      meta: { workspace: 'auth' },
      matched: [{ workspace: 'auth', requiresAuth: false }]
    }
    const staff = state({ role: 'admin' })
    const confirmed = input({ ...authTarget, fullPath: authTarget.path + '?course_auth=1&redirect=%2Ftraining%2Fcourse%2F12' })
    expect(resolveGuardDecision(confirmed, staff)).toEqual({ action: 'allow' })
    expect(resolveGuardDecision(confirmed, state({ role: 'admin', subdomain: 'admin' }))).toEqual({ action: 'workspace-home' })
    const invalid = input({ ...authTarget, fullPath: authTarget.path + '?course_auth=1&redirect=%2F%2Fother.test' })
    expect(resolveGuardDecision(invalid, staff)).toEqual({ action: 'workspace-home' })
  })
})

// ===== 步骤 3：需登录而未登录 =====

describe('authRequiredStep', () => {
  it('公开路由（无 requiresAuth）→ 决策 allow（短路后续角色/预筛步骤）', () => {
    expect(
      resolveGuardDecision(
        input({ meta: { requiresAuth: false, workspace: 'training' }, matched: [{ requiresAuth: false }] }),
        state({ isLoggedIn: false, hasValidToken: false, role: '' })
      )
    ).toEqual({ action: 'allow' })
  })

  it('需登录且 token 有效 → 交给后续步骤', () => {
    expect(resolveGuardDecision(input(), state())).toEqual({ action: 'allow' })
  })

  it('需登录而 token 缺失 → 清登录态回主登录页（带 redirect 回跳）', () => {
    const d = resolveGuardDecision(
      input({ fullPath: '/training/courses?a=1' }),
      state({ isLoggedIn: false, hasValidToken: false, role: '' })
    )
    expect(d).toEqual({
      action: 'redirect',
      to: { path: '/login', query: { redirect: '/training/courses?a=1' } },
      clearAuth: true
    })
  })

})

// ===== 步骤 4：专属子域身份匹配（#1614 / ADR-0071）=====

describe('subdomainRoleStep', () => {
  // 登录页 fixture：清理后管线重跑的着陆点（auth 工作区不再触发本步骤，无循环）
  const loginPage = {
    path: '/login',
    fullPath: '/login',
    name: 'Login',
    meta: { workspace: 'auth', requiresAuth: false },
    matched: [{ workspace: 'auth', requiresAuth: false }]
  }

  it('学员登录态访问 mentor. 受限页 → 清登录态回 /login 并携带回跳（而非角色回落弹去 training 子域）', () => {
    const d = subdomainRoleStep(
      input({ meta: { requiresAuth: true, role: 'tutor', workspace: 'tutor' }, path: '/training/tutor', fullPath: '/training/tutor' }),
      state({ subdomain: 'tutor', role: 'hrwai_user' })
    )
    expect(d).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training/tutor' } }, clearAuth: true })
  })

  it.each([
    ['tutor', 'tutor', 'tutor', '/training/tutor'],
    ['admin', 'admin', 'manage', '/admin/dashboard'],
    ['recruit', 'recruiter', 'recruit', '/recruit']
  ] as const)('%s 子域：学员闯本子域受限页 → 清登录态回登录页', (sub, role, ws, home) => {
    const d = subdomainRoleStep(
      input({ meta: { requiresAuth: true, role, workspace: ws }, path: home, fullPath: home }),
      state({ subdomain: sub, role: 'hrwai_user' })
    )
    expect(d).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: home } }, clearAuth: true })
  })

  it.each([
    ['tutor', 'tutor', 'tutor', '/training/tutor'],
    ['admin', 'admin', 'manage', '/admin/dashboard'],
    ['recruit', 'recruiter', 'recruit', '/recruit']
  ] as const)('%s 子域：缺席角色本人访问 → 本步骤放行（null）', (sub, role, ws, home) => {
    expect(
      subdomainRoleStep(
        input({ meta: { requiresAuth: true, role, workspace: ws }, path: home, fullPath: home }),
        // admin 是动态角色：能力集「已落定」是后续步骤的前置（#1645），本用例只看第 4 步的结论
        state({ subdomain: sub, role, capabilitiesSettled: true })
      )
    ).toBeNull()
  })

  it('共号子域（training）不拦；IP 直连旁路（无子域概念，学员闯 tutor 工作区交由角色校验回落学员区）', () => {
    expect(resolveGuardDecision(input(), state({ subdomain: 'training', role: 'hrwai_user' }))).toEqual({ action: 'allow' })
    expect(
      resolveGuardDecision(
        input({ meta: { requiresAuth: true, role: 'tutor', workspace: 'tutor' } }),
        state({ subdomain: 'tutor', role: 'hrwai_user', ipDirect: true })
      )
    ).toEqual({ action: 'redirect', to: '/training' })
  })

  it('未登录不拦：交给 authRequiredStep 的登录引导（同向回 /login，且此前已清登录态）', () => {
    const d = subdomainRoleStep(
      input({ meta: { requiresAuth: true, role: 'tutor', workspace: 'tutor' } }),
      state({ subdomain: 'tutor', isLoggedIn: false, hasValidToken: false, role: '' })
    )
    expect(d).toBeNull()
  })

  it('登录页不触发本步骤：已登录学员在 mentor. 打开 /login 仍按 authPageStep 回本子域工作区；清理后重跑（未登录）放行登录页', () => {
    expect(
      resolveGuardDecision(loginPage, state({ subdomain: 'tutor', role: 'hrwai_user' }))
    ).toEqual({ action: 'workspace-home' })
    expect(
      resolveGuardDecision(loginPage, state({ subdomain: 'tutor', isLoggedIn: false, hasValidToken: false, role: '' }))
    ).toEqual({ action: 'allow' })
  })
})

// ===== 步骤 4c：回落出口的子域身份不变式（#1651 / ADR-0075）=====

describe('workspaceFallback 的子域身份不变式（回落出口不得跨子域送客）', () => {
  // 场景 fixture：training. 子域根路径经 / redirect 落到的学员受限页
  const trainingHome = {
    path: '/training',
    fullPath: '/training',
    name: 'StudentDashboard',
    meta: { requiresAuth: true, workspace: 'training', role: 'hrwai_user' },
    matched: [{ requiresAuth: true, workspace: 'training', role: 'hrwai_user' }]
  }
  // 登录页 fixture：清态后管线重跑的着陆点
  const loginPage = {
    path: '/login',
    fullPath: '/login',
    name: 'Login',
    meta: { workspace: 'auth', requiresAuth: false },
    matched: [{ workspace: 'auth', requiresAuth: false }]
  }

  it.each([
    ['tutor'],
    ['admin']
  ] as const)('%s Cookie 开 training. 受限页 → 清态回 /login（原为角色回落弹 mentor./admin.）', (role) => {
    // admin 与 tutor 都是动态角色（#2600 起讲师也走数据层）：能力集未落定会先被 4b 补拉一轮
    // （一次冗余请求，随后被清态），故两者都显式 settled。
    const d = resolveGuardDecision(
      trainingHome,
      state({ subdomain: 'training', role, ...settled([role === 'admin' ? 'admin.access' : 'tutor.access']) })
    )
    expect(d).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
  })

  it('recruiter Cookie 开 training. 受限页 → 清态回 /login（/training 自绕死循环一并消除）', () => {
    const d = resolveGuardDecision(trainingHome, state({ subdomain: 'training', role: 'recruiter' }))
    expect(d).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
  })

  it('IP 直连（无子域概念）→ 工作台角色清态回登录页（旧 Vue 不再承载管理/导师/招聘端）', () => {
    for (const role of ['admin', 'tutor', 'recruiter']) {
      expect(
        resolveGuardDecision(input(), state({ role, ipDirect: true, ...settled(role === 'admin' ? ['admin.access'] : role === 'tutor' ? ['tutor.access'] : []) }))
      ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
    }
  })

  it('未登录短路（authRequiredStep）不受影响：匿名开 training. 受限页 → 照旧回 /login?redirect（无死循环）', () => {
    expect(
      resolveGuardDecision(trainingHome, state({ isLoggedIn: false, hasValidToken: false, role: '' }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
    expect(
      resolveGuardDecision(loginPage, state({ isLoggedIn: false, hasValidToken: false, role: '' }))
    ).toEqual({ action: 'allow' })
  })
})

// ===== 步骤 5：角色校验（工作区 × 角色） =====

describe('roleStep', () => {
  it('meta.role 单角色匹配 / meta.roles 多角色匹配 / 无角色声明 → 放行', () => {
    expect(resolveGuardDecision(input(), state({ role: 'hrwai_user' }))).toEqual({ action: 'allow' })
    expect(
      resolveGuardDecision(
        input({ meta: { requiresAuth: true, roles: ['hrwai_user', 'tutor'], workspace: 'training' } }),
        state({ role: 'tutor', ...settled(['tutor.access']) })
      )
    ).toEqual({ action: 'allow' })
    expect(
      resolveGuardDecision(
        input({ meta: { requiresAuth: true, workspace: 'training' } }),
        state({ role: 'recruiter' })
      )
    ).toEqual({ action: 'allow' })
  })

  it('admin 闯学员区 → 清态回登录页（training. 子域与 IP 直连均如此；旧 Vue 不再承载管理端）', () => {
    // training. 子域（#1651）：/training 不属于 admin → 清态回本子域登录页。
    expect(
      resolveGuardDecision(input(), state({ role: 'admin', subdomain: 'training', ...settled(['admin.access']) }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
    // IP 直连（无子域概念）：无子域名可交接，同样清态回登录页。
    expect(
      resolveGuardDecision(input(), state({ role: 'admin', ipDirect: true, ...settled(['admin.access']) }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
  })

  it('tutor 闯学员区 → 清态回登录页（training. 子域与 IP 直连均如此；旧 Vue 不再承载导师端）', () => {
    // training. 子域：/training 不属于 tutor → 清态回本子域登录页。
    expect(
      resolveGuardDecision(input(), state({ role: 'tutor', subdomain: 'training', ...settled(['tutor.access']) }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
    // IP 直连（无子域概念）：无子域名可交接，同样清态回登录页。
    expect(
      resolveGuardDecision(input(), state({ role: 'tutor', ipDirect: true, ...settled(['tutor.access']) }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
  })

  it('未知角色闯受限页 → 回学员工作区（IP 直连）；training. 子域上 → 清态回登录页（#1651）', () => {
    expect(
      resolveGuardDecision(input(), state({ role: 'manager', ipDirect: true }))
    ).toEqual({ action: 'redirect', to: '/training' })
    expect(
      resolveGuardDecision(input(), state({ role: 'manager', subdomain: 'training' }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training' } }, clearAuth: true })
  })
})

// ===== 步骤 6：无证件 onboarding 预筛 =====


// ===== 管线编排：步骤顺序即既有守卫求值序 =====

describe('resolveGuardDecision（顺序与优先级）', () => {
  it('子域边界先于登录态：main 子域名访问 /login（即使未登录）→ 先整页跳 training', () => {
    const d = resolveGuardDecision(
      input({ meta: { workspace: 'auth' }, path: '/login', fullPath: '/login', matched: [{ workspace: 'auth' }] }),
      state({ subdomain: 'main', isLoggedIn: false, hasValidToken: false, role: '' })
    )
    expect(d).toEqual({ action: 'external', target: 'training', path: '/login' })
  })

  it('未登录短路先于角色校验：token 缺失的 admin 访问学员区 → 回登录而非管理员工作台', () => {
    const d = resolveGuardDecision(
      input(),
      state({ role: 'admin', isLoggedIn: false, hasValidToken: false })
    )
    expect(d).toEqual({
      action: 'redirect',
      to: { path: '/login', query: { redirect: '/training' } },
      clearAuth: true
    })
  })

  it('角色校验先于预筛：无证件学员闯 tutor 工作区（IP 直连，无子域身份匹配）→ 先按角色回落', () => {
    const d = resolveGuardDecision(
      input({ meta: { requiresAuth: true, role: 'tutor', workspace: 'tutor' } }),
      state({ ipDirect: true })
    )
    expect(d).toEqual({ action: 'redirect', to: '/training' })
  })

  it('全步骤放行 → allow', () => {
    expect(resolveGuardDecision(input(), state())).toEqual({ action: 'allow' })
  })
})
// ===== 步骤 4b：能力校验（ADR-0047 §1/§2 / spec #930）=====
//
// 判据不再是页面自己抄的角色清单，而是「页面声明需要什么能力 + 该角色的可达面」。
// 三条语义边界在这里钉死：需要登录的页面才判能力、公开页不因能力位被锁死、无能力声明则不判。
//
// #1618 段1 起可达面有**两条路径**（判定收在 utils/authzRuntime.holdsCapability）：
//   - 静态角色（学员/讲师/招聘者）→ 生成的能力表；
//   - 动态角色（管理端）→ **运行时能力集**（登录后由 GET /admin/me/capabilities 下发）。
// 后者未加载时一律不放行（fail closed）：静态表对 admin 有意为空，回落等于放行。
//
// #1645 起「未加载」不再直接进本步：4b 的 capabilityLoadStep 先把「装载中」与「装载落定」
// 分开（前者补拉、后者才判），本节的用例因此都显式声明集合**已落定**（settled(...)）。
describe('capabilityStep（能力校验）', () => {
  const trainingPage = (capability: string) => ({
    path: '/training/forum',
    fullPath: '/training/forum',
    name: 'ForumPage',
    meta: { requiresAuth: true, workspace: 'training', capability },
    matched: [{ requiresAuth: true, workspace: 'training', capability }]
  })

  it('能力不匹配 → 回落到角色可去的工作区（admin 闯学员页：IP 直连与 training. 子域均清态回登录页）', () => {
    const page = trainingPage('course.learn')
    expect(
      resolveGuardDecision(page, state({ role: 'admin', ipDirect: true, ...settled([]) }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training/forum' } }, clearAuth: true })
    expect(
      resolveGuardDecision(page, state({ role: 'admin', subdomain: 'training', ...settled([]) }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training/forum' } }, clearAuth: true })
  })

  it('管理端能力来自运行时集合：命中 → 放行', () => {
    const d = resolveGuardDecision(
      trainingPage('forum.moderate'),
      state({ role: 'admin', subdomain: 'training', ...settled(['forum.moderate']) })
    )
    expect(d.action).toBe('allow')
  })

  it('管理端能力未命中（装载已落定）→ 不放行当前页，也不回落静态表（fail closed）', () => {
    for (const capabilities of [[], ['audit.read']]) {
      const d = resolveGuardDecision(
        trainingPage('forum.moderate'),
        state({ role: 'admin', subdomain: 'training', ...settled(capabilities) })
      )
      expect(d).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training/forum' } }, clearAuth: true })
    }
  })

  it('能力集还没落定 → 先补拉（load-capabilities），而不是判「没有能力」（#1645）', () => {
    // 线上形态：登录后第一次导航就落在受限页上，而能力集要等一次网络往返。
    const page = trainingPage('forum.moderate')
    expect(resolveGuardDecision(page, state({ role: 'admin', subdomain: 'training' }))).toEqual({
      action: 'load-capabilities'
    })
    // 补拉完（ready 或 failed 都算落定）→ 回到常规判定：failed 时集合为空，按空集算落点
    expect(
      resolveGuardDecision(page, state({ role: 'admin', subdomain: 'training', ...settled([]) }))
    ).toEqual({ action: 'redirect', to: { path: '/login', query: { redirect: '/training/forum' } }, clearAuth: true })
  })

  it('装载前置排在角色回落之前：admin 闯学员区且能力集未落定 → 先补拉，不先按空集回落', () => {
    // IP 直连（无子域概念）：补拉后按空集走角色回落
    const d = resolveGuardDecision(input(), state({ role: 'admin', ipDirect: true }))
    expect(d).toEqual({ action: 'load-capabilities' })
  })

  it('公开页不等能力集：管理员开 /ai-assistant 时未落定也照常放行', () => {
    const aiPage = {
      path: '/ai-assistant',
      fullPath: '/ai-assistant',
      name: 'AIAssistant',
      meta: { requiresAuth: false, workspace: 'training', capability: 'ai_assistant.use' },
      matched: [{ requiresAuth: false, workspace: 'training', capability: 'ai_assistant.use' }]
    }
    expect(resolveGuardDecision(aiPage, state({ role: 'admin' }))).toEqual({ action: 'allow' })
  })

  it('静态角色不受装载前置影响：未落定也照常判定（可达面来自生成的能力表）', () => {
    expect(resolveGuardDecision(input(), state({ role: 'hrwai_user' }))).toEqual({ action: 'allow' })
  })

  it('公开页声明了能力也不判：requiresAuth 全 false 时任意角色（含未登录）可访问', () => {
    const aiPage = {
      path: '/ai-assistant',
      fullPath: '/ai-assistant',
      name: 'AIAssistant',
      meta: { requiresAuth: false, workspace: 'training', capability: 'ai_assistant.use' },
      matched: [{ requiresAuth: false, workspace: 'training', capability: 'ai_assistant.use' }]
    }
    expect(resolveGuardDecision(aiPage, state({ role: 'admin' })).action).toBe('allow')
    expect(resolveGuardDecision(aiPage, state({ isLoggedIn: false, role: '', hasValidToken: false })).action).toBe('allow')
  })

  it('未声明 capability 的页面不受能力校验影响（登录 + 角色即可）', () => {
    const d = resolveGuardDecision(input({ meta: { requiresAuth: true, workspace: 'training' }, matched: [{ requiresAuth: true, workspace: 'training' }] }), state())
    expect(d.action).toBe('allow')
  })

  it('能力位来自生成表：学员访问 forum.moderate 被拒、forum.participate 放行', () => {
    expect(resolveGuardDecision(trainingPage('forum.moderate'), state()).action).toBe('redirect')
    expect(resolveGuardDecision(trainingPage('forum.participate'), state()).action).toBe('allow')
  })
})
