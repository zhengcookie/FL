import { AI_AGENTS } from './aiFeatures'
import type { IconName } from '@/icons/registry'
// 页面描述符（ADR-0047 §2 / spec #930）：**一个页面的唯一事实源**。
//
// 一张描述符同时回答四件事——路由记录（path / component / meta）、导航项（分组 / 标签 /
// 图标 / 详情页归属）、可见性判据（capability，来自后端能力表的 codegen）、工作区（meta.workspace）。
// `router/index.ts` 与 `config/navigation.ts` 都从本文件派生，二者不再各自维护清单；
// `config/__tests__/pages.spec.ts` 断言「描述符 ↔ 路由 ↔ 导航」三者互等。
//
// 约定：
// - `path` 一律写**绝对路径**，派生子路由时按 layout 的 basePath 去掉前缀；
// - `layout` 缺省 = 顶层记录（无布局外壳，如认证页与 AI 助手）；
// - `requiresAuth` **必填**（票8a：不写就编译报错；公开页 = 显式 false 的登记清单，见 pages.spec.ts）；
// - `capability` 是**可见性判据**（角色资格），数据级不变式（所有权/证件作用域/状态前置）不进这里。
//
// 路由名单一事实源（ADR-0060 票8b，接替已删除的 config/routeNames.ts 常量表）：
// `RouteName` 由下面这张表派生（先派生、后标注，见 pagesData 之后那三行），不再有第二份手工名单。
// 跳转一律走本文件的 `href(name, params?)`，路径同样由表派生——手拼绝对路径由
// `src/config/__tests__/routeHref.spec.ts` 的守卫拦下。
import type { Component } from 'vue'
import type { RouteLocationNamedRaw, RouteParamsRaw } from 'vue-router'
import type { AuthzCapability } from './authz'

/** 布局键：一个页面最多属于一个布局外壳。 */
export type LayoutKey = 'training'

/** 工作区（meta.workspace）：守卫据此判定子域名/回跳目标；与布局不必一一对应。 */
export type Workspace = 'auth' | 'training' | 'ai'
export const VALUATION_PATH = '/agents/valuation'

/** 导航项描述（分组由 navGroups 提供标签与图标；parent 表达二级分组）。 */
export interface PageNav {
  /** 侧栏分组 key（见 navGroups） */
  group: string
  label: string
  icon?: IconName | Component
  /** 除本页 routeName 外还应高亮的路由（详情页归属） */
  activeRouteNames?: readonly RouteName[]
  routeParams?: Record<string, string | number>
  /** 外链（跨子域）导航项：无路由，只有地址 */
  externalUrl?: string
  /** 二级分组：父导航项的路由名（如真题练习挂题库练习之下） */
  parent?: RouteName
  /** 同级排序（缺省按描述符声明序） */
  order?: number
}

/** 页面描述符。 */
export interface PageDescriptor {
  name: RouteName
  /** 绝对路径（如 /training/forum/:topicId） */
  path: string
  component: () => Promise<unknown>
  /** 缺省 = 顶层记录 */
  layout?: LayoutKey
  workspace: Workspace
  /**
   * 是否需要登录——**必填：没有缺省值，也不靠父布局的 meta 继承**（ADR-0060 票8a）。
   * 改必填前，顶层记录（无父布局可继承）漏写这一行 = 静默公开；改后，写不出来就编译报错。
   * 公开页面因此是一份可逐名核对的显式清单，由 __tests__/pages.spec.ts 锁定。
   */
  requiresAuth: boolean
  /** 兼容存量 meta.roles（估值历史页） */
  roles?: readonly string[]
  /** 可见性判据：角色需要拥有的能力 */
  capability?: AuthzCapability
  /**
   * 是否进 keep-alive 缓存（#1620）。
   *
   * **缺省 false（逐页 opt-in）**，而不是「管理端默认全缓存」：本仓有过「带副作用的状态被缓存
   * 后串页」的教训（旧侧栏外壳曾为此完全不用 keep-alive）。默认不缓存时，漏标一个
   * 生成/编辑类页面的代价只是「切回来状态丢了」；反过来则是「状态串到别的页面」。
   *
   * 开启的页面**必须**把组件名设成它自己的路由名（`defineOptions({ name })`）——
   * keep-alive 的 `include` 按组件名匹配，没对上等于白标。旧管理端缓存页已随
   * workbench 迁出，剩余页面暂无 keepAlive 声明。
   */
  keepAlive?: boolean
  /**
   * **非导航页**的展示名（标签栏标题等）；导航页一律用 `nav.label`。
   *
   * 没有 nav 的非导航页（如 AI 智能体路由）用此字段提供展示名；导航页仍以 `nav.label` 为准。
   * 导航页不要用本字段写标题——那是同一事实的第二份来源。
   */
  title?: string
  /** 出现在侧栏时填写 */
  nav?: PageNav
}

/** 布局外壳定义（basePath 用于派生子路由的路径前缀）。 */
export interface LayoutDef {
  key: LayoutKey
  basePath: string
  component: () => Promise<unknown>
  workspace: Workspace
  requiresAuth: boolean
  /** 布局级角色约束（缺省 = 任意已登录角色） */
  role?: string
}

// ===== 布局外壳（顺序即注册顺序）=====
export const layouts: LayoutDef[] = [
  { key: 'training', basePath: '/training', component: () => import('@/layouts/TrainingLayout.vue'), workspace: 'training', requiresAuth: true, role: 'hrwai_user' },
]

/** 侧栏分组（按工作区分表；顺序即渲染顺序）。 */
export interface NavGroup {
  key: string
  label: string
  standalone?: boolean
  icon?: IconName | Component
}

export const navGroups: Record<string, NavGroup[]> = {
  training: [
    { key: 'learning', label: '学习中心', icon: 'house-filled' },
    { key: 'exam', label: '题库与考试', icon: 'square-pen' },
    { key: 'interactive', label: '互动与工具', icon: 'message-circle' },
    { key: 'personal', label: '个人', icon: 'user' }
  ]
}

// ===== 页面描述符表（按工作区成组，组内声明序即导航序）=====
// **先派生、后标注**（ADR-0060 票8b）：表本体不写类型标注，只 `as const`——于是每条记录的
// `name` 字面量在推断期就定型，`RouteName` 由它派生；随后 `pages` 再显式标注回
// `readonly PageDescriptor[]`，形状错漏（少写 workspace、capability 拼错……）仍由这一行接住。
// 类型循环只存在于「pages: PageDescriptor[] 且 PageDescriptor.name: RouteName 且 RouteName 又由
// pages 派生」这一种写法里，拆成两步即消失。
const pagesData = [
  // ---------- 认证页（顶层，无布局）----------
  { name: 'Login', path: '/login', component: () => import('@/pages/auth/Login.vue'), workspace: 'auth', requiresAuth: false },
  { name: 'Register', path: '/register', component: () => import('@/pages/auth/Register.vue'), workspace: 'auth', requiresAuth: false },
  { name: 'ForgotPassword', path: '/forgot-password', component: () => import('@/pages/auth/ForgotPassword.vue'), workspace: 'auth', requiresAuth: false },

  // ---------- 学员工作区（TrainingLayout）----------
  { name: 'StudentDashboard', path: '/training', component: () => import('@/pages/student/Dashboard.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'student.access', nav: { group: 'learning', label: '仪表盘', icon: 'house-filled', order: 1 } },
  { name: 'CourseList', path: '/training/courses', component: () => import('@/pages/student/PublicCourseCatalog.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'course.learn', nav: { group: 'learning', label: '课程中心', icon: 'notebook', activeRouteNames: ['ChapterView', 'PublicCourseDetail'], order: 2 } },
  { name: 'PublicCourseDetail', path: '/training/course/:courseId', component: () => import('@/pages/student/PublicCourseDetail.vue'), workspace: 'training', requiresAuth: false },
  { name: 'StudentSearch', path: '/training/search', component: () => import('@/pages/student/SearchPage.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'search.use', nav: { group: 'learning', label: '全局搜索', icon: 'search', order: 4 } },
  { name: 'StudentMaterials', path: '/training/materials', component: () => import('@/pages/student/Materials.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'material.read', nav: { group: 'learning', label: '学习资料', icon: 'files', order: 3 } },
  { name: 'StudentFavorites', path: '/training/favorites', component: () => import('@/pages/student/Favorites.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'favorite.manage', nav: { group: 'personal', label: '我的收藏', icon: 'star', order: 3 } },
  // 我的笔记（ADR-0055）：题目笔记的汇集读面 + 独立笔记 CRUD。
  // 能力点用 student.access（学员工作区入口）而非新建能力位：笔记是纯用户私有数据，
  // 后端 /api/notes 与既有 /api/questions/:id/note 一样只要求登录（口径见 ADR-0055）。
  { name: 'StudentNotebook', path: '/training/notes', component: () => import('@/pages/student/Notebook.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'student.access', nav: { group: 'personal', label: '我的笔记', icon: 'sticky-note', order: 4 } },
  { name: 'ForumPage', path: '/training/forum', component: () => import('@/pages/student/ForumPage.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'forum.participate', nav: { group: 'interactive', label: '学员论坛', icon: 'message-circle', activeRouteNames: ['ForumDetail'], order: 1 } },
  { name: 'ForumAsk', path: '/training/forum/ask', component: () => import('@/pages/student/ForumAskPage.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'forum.participate' },
  { name: 'ForumDetail', path: '/training/forum/:topicId', component: () => import('@/pages/student/ForumDetail.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'forum.participate' },
  // 外链中转页是**独立页面**：不挂布局外壳（无侧栏、无主题切换入口），只继承全局主题。
  // 脱离布局后，布局级的 role: hrwai_user 不再经 meta 继承，故在此显式声明（行为不变）。
  { name: 'LinkOut', path: '/training/link-out', component: () => import('@/pages/student/LinkOutPage.vue'), workspace: 'training', requiresAuth: true, roles: ['hrwai_user'] },
  { name: 'ChapterView', path: '/training/course/:courseId/chapter/:chapterId', component: () => import('@/pages/student/ChapterView.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'course.learn' },
  // ADR-0049 决策 4：搜索结果的落点（无落点者不得进搜索结果）
  { name: 'StudentFeaturedDetail', path: '/training/featured/:id', component: () => import('@/pages/student/FeaturedDetail.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'student.access' },
  { name: 'StudentQuestionDetail', path: '/training/questions/:id', component: () => import('@/pages/student/QuestionDetail.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'question.practice' },
  { name: 'QuestionBank', path: '/training/question-bank', component: () => import('@/pages/student/QuestionBank.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'question.practice', nav: { group: 'exam', label: '题库练习', icon: 'square-pen', order: 1 } },
  { name: 'MockExam', path: '/training/mock-exam', component: () => import('@/pages/student/MockExam.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'mock_exam.take', nav: { group: 'exam', label: '模拟考试', icon: 'file-text', order: 2 } },
  { name: 'WrongQuestions', path: '/training/wrong-questions', component: () => import('@/pages/student/WrongQuestions.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'question.practice', nav: { group: 'exam', label: '错题本', icon: 'circle-x-filled', order: 3 } },
  { name: 'RealExamPapers', path: '/training/real-exam', component: () => import('@/pages/student/RealExamPapers.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'real_exam.take', nav: { group: 'exam', label: '真题练习', icon: 'file-text', parent: 'QuestionBank' } },
  { name: 'RealExamPractice', path: '/training/real-exam/practice/:paperId', component: () => import('@/pages/student/RealExamPractice.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'real_exam.take' },
  { name: 'CheckIn', path: '/training/check-in', component: () => import('@/pages/student/CheckInPage.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'check_in.use', nav: { group: 'personal', label: '每日打卡', icon: 'calendar', order: 2 } },
  { name: 'TaskCenter', path: '/training/task-center', component: () => import('@/pages/student/TaskCenter.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'points.use', nav: { group: 'personal', label: '任务中心', icon: 'trophy', order: 1 } },
  { name: 'PointsLedger', path: '/training/task-center/points', component: () => import('@/pages/student/PointsLedger.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'points.use' },
  { name: 'StudentProfile', path: '/training/profile', component: () => import('@/pages/student/Profile.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'student.access', nav: { group: 'personal', label: '个人资料', icon: 'user', order: 5 } },
  { name: 'StudentResume', path: '/training/resume', component: () => import('@/pages/student/ResumePage.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'resume.manage', nav: { group: 'personal', label: '我的简历', icon: 'file-text', order: 6 } },
  { name: 'StudentResumeEdit', path: '/training/resume/edit', component: () => import('@/pages/student/ResumeEdit.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'resume.manage' },
  { name: 'JobPlaza', path: '/training/jobs', component: () => import('@/pages/student/JobPlaza.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'job.apply', nav: { group: 'personal', label: '职位广场', icon: 'building-2', activeRouteNames: ['JobDetail'], order: 7 } },
  { name: 'JobDetail', path: '/training/jobs/:id', component: () => import('@/pages/student/JobDetail.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'job.apply' },
  { name: 'MyApplications', path: '/training/applications', component: () => import('@/pages/student/MyApplications.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'job.apply', nav: { group: 'personal', label: '我的投递', icon: 'file-text', order: 8 } },

  // ---------- AI 工作台----------
  { name: 'AIAssistant', path: '/agents', component: () => import('@/pages/ai-assistant/AgentLobbyPage.vue'), workspace: 'ai', requiresAuth: false, title: 'AI 工作台' },
  ...AI_AGENTS.map(agent => ({
    name: agent.route_name,
    path: '/agents/' + agent.key,
    component: agent.key === 'valuation'
      ? () => import('@/pages/ai-assistant/AIAssistantPage.vue')
      : () => import('@/pages/ai-assistant/FeatureChatPage.vue'),
    workspace: 'ai' as const,
    requiresAuth: agent.requires_auth,
    roles: agent.requires_auth ? ['hrwai_user'] : undefined,
    capability: agent.requires_auth ? 'ai_assistant.use' as const : undefined,
    title: agent.title
  })),
  // 帮助中心（#1079）：分类 + 手风琴 Q&A，搜索走端上过滤（不新增搜索接口、不进全局搜索域）
  { name: 'StudentHelpCenter', path: '/training/help', component: () => import('@/pages/student/HelpCenter.vue'), layout: 'training', workspace: 'training', requiresAuth: true, capability: 'faq.read', nav: { group: 'interactive', label: '帮助中心', icon: 'circle-question-filled', order: 3 } }

] as const

/**
 * 全部合法路由名（ADR-0027 C6 类型收紧的名单，自本表派生）。
 *
 * 取代 config/routeNames.ts 那份「键恒等于值」的手工表：本表是页面唯一事实源，名单不再需要
 * 第二处同步。连带效果——`legacyRedirects` / 布局重定向 / 任何 `href()` 调用指向**不在本表内**
 * 的名字，从「静默断链」变成编译报错。
 */
export type RouteName = (typeof pagesData)[number]['name']

/** 对外只读面：消费者仍按 PageDescriptor 读，形状错漏在这行被接住。 */
export const pages: readonly PageDescriptor[] = pagesData

/**
 * 跳转入口：**路径由描述符表派生**，调用处不再手拼绝对路径字符串（ADR-0060 票8b）。
 *
 * 返回 named location，解析交给 vue-router 按路由名去查本表派生出的记录——表因此是路径的
 * 唯一出处，改名 / 改 path 只动一行。需要 query / hash 的调用点在展开结果上补：
 * `router.push({ ...href('Login'), query: { redirect } })`。
 *
 * 出口类型取 `RouteLocationNamedRaw`（`RouteLocationRaw` 的具名分支）而不是联合类型本身：
 * 上面那种 `{ ...href(...), query }` 的展开写法要求操作数是单一对象类型，联合类型展开不了。
 * 对消费者无差别——具名位置本来就是合法的路由位置。
 */
export function href(name: RouteName, params?: RouteParamsRaw): RouteLocationNamedRaw {
  return params ? { name, params } : { name }
}

/** 该工作区声明了导航的页面描述符（保持声明序）。 */
export function navPages(workspace: Workspace): PageDescriptor[] {
  return pages.filter(p => p.workspace === workspace && !!p.nav)
}

/** 跨子域外链导航项：没有路由，只有地址（同样只在这里声明一次）。 */
export interface ExternalNavItem {
  key: string
  label: string
  group: string
  icon?: IconName | Component
  externalUrl: string
}

export const externalNavItems: Record<string, ExternalNavItem[]> = {
  training: [
    { key: 'ai-workspace', label: 'AI 工作台', group: 'interactive', icon: 'wand-sparkles', externalUrl: 'https://ai.gdyidao.cn/' },
    // 门户已迁 EdgeOne（票 #1742）：主域 www.hrwai.cn；旧域只留「301 + API」。
    { key: 'featured', label: '内容精选', group: 'interactive', icon: 'file-text', externalUrl: 'https://www.hrwai.cn/news' }
  ]
}
