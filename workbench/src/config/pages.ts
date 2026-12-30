import type { LucideIcon } from 'lucide-react'
import {
  Activity, BadgeCheck, BarChart3, BookOpen, Bot, Briefcase, Building2, ClipboardList,
  FileCheck2, FileText, Files, FolderOpen, GraduationCap, HelpCircle, LayoutDashboard,
  ListChecks, MapPin, MessageSquare, MessageSquareWarning, ScrollText, Send,
  ShieldCheck, SlidersHorizontal, Sparkles, Tags, UserCheck, UserCog, Users,
} from 'lucide-react'
import type { AuthzCapability } from '@/contracts/authz.gen'
import { capabilityHeld } from '@/lib/capability'
import type { Workspace } from '@/lib/workspace'
import { WORKSPACE_META } from '@/lib/workspace'

export interface PageNav {
  group: string
  order: number
  icon: LucideIcon
  parent?: string
}

export interface PageDef {
  id: string
  path: string
  workspace: Workspace
  title: string
  capability?: AuthzCapability
  nav?: PageNav
  /** 详情页归属的导航页（用于侧栏高亮、面包屑与返回）。 */
  belongsTo?: string
}

const NAV_GROUPS: Record<Workspace, readonly string[]> = {
  admin: ['工作台', '审核处理', '教学管理', '用户与招聘', '内容运营', '系统与数据'],
  tutor: [''],
  recruit: [''],
}

export const PAGES: readonly PageDef[] = [
  // ---------------- 管理端 ----------------
  { id: 'AdminDashboard', path: '/admin/dashboard', workspace: 'admin', title: '工作台', capability: 'admin.access', nav: { group: '工作台', order: 1, icon: LayoutDashboard } },
  { id: 'ProfileReview', path: '/admin/profile-review', workspace: 'admin', title: '资料审核', capability: 'profile.review', nav: { group: '审核处理', order: 1, icon: UserCheck } },
  { id: 'ContributionManage', path: '/admin/contribution-manage', workspace: 'admin', title: '投稿管理', capability: 'contribution.review', nav: { group: '审核处理', order: 2, icon: FileCheck2 } },
  { id: 'QuestionReview', path: '/admin/question-review', workspace: 'admin', title: '题库审核', capability: 'question.review', nav: { group: '审核处理', order: 3, icon: ListChecks } },
  { id: 'ChapterReview', path: '/admin/chapter-review', workspace: 'admin', title: '章节审核', capability: 'chapter.review', nav: { group: '审核处理', order: 4, icon: ClipboardList } },
  { id: 'CourseCatalog', path: '/admin/course-catalog', workspace: 'admin', title: '课程管理', capability: 'course.manage', nav: { group: '教学管理', order: 1, icon: FolderOpen } },
  { id: 'PositionManage', path: '/admin/positions', workspace: 'admin', title: '岗位管理', capability: 'position.manage', nav: { group: '教学管理', order: 2, icon: MapPin } },
  { id: 'CredentialManage', path: '/admin/credentials', workspace: 'admin', title: '证件管理', capability: 'credential.manage', nav: { group: '教学管理', order: 3, icon: BadgeCheck } },
  { id: 'HrwaiUserManage', path: '/admin/hrwai-users', workspace: 'admin', title: '用户管理', capability: 'hrwai_user.manage', nav: { group: '用户与招聘', order: 1, icon: Users } },
  { id: 'TutorManage', path: '/admin/tutors', workspace: 'admin', title: '导师管理', capability: 'tutor.manage', nav: { group: '用户与招聘', order: 2, icon: GraduationCap } },
  { id: 'RecruiterManage', path: '/admin/recruiters', workspace: 'admin', title: '招聘者管理', capability: 'recruiter.manage', nav: { group: '用户与招聘', order: 3, icon: Building2 } },
  { id: 'ForumManage', path: '/admin/forum-manage', workspace: 'admin', title: '论坛管理', capability: 'forum.moderate', nav: { group: '内容运营', order: 1, icon: MessageSquare } },
  { id: 'ContentGenerate', path: '/admin/content-generate', workspace: 'admin', title: '内容生成', capability: 'content.generate', nav: { group: '内容运营', order: 2, icon: Sparkles } },
  { id: 'AdminFaqManage', path: '/admin/faq', workspace: 'admin', title: '帮助中心管理', capability: 'faq.manage', nav: { group: '内容运营', order: 3, icon: HelpCircle } },
  { id: 'AdminFeedbackManage', path: '/admin/feedback', workspace: 'admin', title: '学员反馈', capability: 'feedback.manage', nav: { group: '内容运营', order: 4, icon: MessageSquareWarning } },
  { id: 'Statistics', path: '/admin/statistics', workspace: 'admin', title: '统计分析', capability: 'statistics.read', nav: { group: '系统与数据', order: 1, icon: BarChart3 } },
  { id: 'AuditLogs', path: '/admin/audit-logs', workspace: 'admin', title: '审计日志', capability: 'audit.read', nav: { group: '系统与数据', order: 2, icon: ScrollText } },
  { id: 'AdminInspection', path: '/admin/inspection', workspace: 'admin', title: '巡检视图', capability: 'inspection.read', nav: { group: '系统与数据', order: 3, icon: Activity } },
  { id: 'ValuationConfigManage', path: '/admin/valuation-config', workspace: 'admin', title: '残值配置', capability: 'valuation.config', nav: { group: '系统与数据', order: 4, icon: SlidersHorizontal } },
  { id: 'AISettings', path: '/admin/ai-settings', workspace: 'admin', title: 'AI 配置', capability: 'ai_config.manage', nav: { group: '系统与数据', order: 5, icon: Bot } },
  { id: 'AdminAccountManage', path: '/admin/accounts', workspace: 'admin', title: '管理员管理', capability: 'admin_account.manage', nav: { group: '系统与数据', order: 6, icon: UserCog } },
  { id: 'AdminRoleManage', path: '/admin/roles', workspace: 'admin', title: '角色权限', capability: 'admin_role.manage', nav: { group: '系统与数据', order: 7, icon: ShieldCheck } },
  { id: 'AdminNoAccess', path: '/admin/no-access', workspace: 'admin', title: '无管理权限' },

  // ---------------- 导师端 ----------------
  { id: 'TutorDashboard', path: '/training/tutor', workspace: 'tutor', title: '仪表盘', capability: 'tutor.access', nav: { group: '', order: 1, icon: LayoutDashboard } },
  { id: 'TutorCourses', path: '/training/tutor/courses', workspace: 'tutor', title: '我的课程', capability: 'tutor.access', nav: { group: '', order: 2, icon: BookOpen } },
  { id: 'TutorChapterManage', path: '/training/tutor/course/$id/chapters', workspace: 'tutor', title: '章节管理', capability: 'tutor.access', belongsTo: 'TutorCourses' },
  { id: 'TutorChapterEdit', path: '/training/tutor/course/$courseId/chapter/$chapterId', workspace: 'tutor', title: '章节编辑', capability: 'course.author', belongsTo: 'TutorCourses' },
  { id: 'TutorQuestionManage', path: '/training/tutor/question-manage', workspace: 'tutor', title: '题库管理', capability: 'question.author', nav: { group: '', order: 3, icon: ListChecks } },
  { id: 'TutorQuestionCreate', path: '/training/tutor/question-create', workspace: 'tutor', title: '创建题目', capability: 'question.author', belongsTo: 'TutorQuestionManage' },
  { id: 'TutorQuestionTags', path: '/training/tutor/question-tags', workspace: 'tutor', title: '标签管理', capability: 'catalog.author', nav: { group: '', order: 4, icon: Tags } },
  { id: 'TutorFileLibrary', path: '/training/tutor/files', workspace: 'tutor', title: '文件库', capability: 'tutorfile.manage', nav: { group: '', order: 5, icon: Files } },
  { id: 'TutorNoAccess', path: '/training/tutor/no-access', workspace: 'tutor', title: '无讲师权限' },

  // ---------------- 招聘端 ----------------
  { id: 'RecruitDashboard', path: '/recruit', workspace: 'recruit', title: '首页', capability: 'recruit.access', nav: { group: '', order: 1, icon: LayoutDashboard } },
  { id: 'RecruitResumes', path: '/recruit/resumes', workspace: 'recruit', title: '简历库', capability: 'application.review', nav: { group: '', order: 2, icon: FileText } },
  { id: 'RecruitResumeDetail', path: '/recruit/resumes/$id', workspace: 'recruit', title: '简历详情', capability: 'application.review', belongsTo: 'RecruitResumes' },
  { id: 'RecruitRequests', path: '/recruit/requests', workspace: 'recruit', title: '我的申请', capability: 'contact.request', nav: { group: '', order: 3, icon: Send } },
  { id: 'RecruitJobManage', path: '/recruit/jobs', workspace: 'recruit', title: '职位管理', capability: 'job.manage', nav: { group: '', order: 4, icon: Briefcase } },
  { id: 'RecruitApplicationList', path: '/recruit/jobs/$id/applications', workspace: 'recruit', title: '投递列表', capability: 'application.review', belongsTo: 'RecruitJobManage' },
  { id: 'RecruitNoAccess', path: '/recruit/no-access', workspace: 'recruit', title: '无招聘权限' },
]

const pageById = new Map(PAGES.map((page) => [page.id, page]))

function normalize(pathname: string): string {
  return pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/'
}

function patternToRegex(pattern: string): RegExp {
  const body = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith('$')) return '[^/]+'
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    })
    .join('/')
  return new RegExp('^' + body + '$')
}

const compiled = PAGES.map((page) => ({ page, regex: patternToRegex(page.path) }))

export function findPageByPath(pathname: string): PageDef | null {
  const path = normalize(pathname)
  const exact = PAGES.find((page) => page.path === path)
  if (exact) return exact
  return compiled.find((entry) => entry.regex.test(path))?.page ?? null
}

export function getPage(id: string): PageDef | undefined {
  return pageById.get(id)
}

export function navPagesOf(workspace: Workspace): PageDef[] {
  const groups = NAV_GROUPS[workspace]
  return PAGES.filter((page) => page.workspace === workspace && page.nav)
    .slice()
    .sort((a, b) => {
      const groupDelta = groups.indexOf(a.nav!.group) - groups.indexOf(b.nav!.group)
      return groupDelta !== 0 ? groupDelta : a.nav!.order - b.nav!.order
    })
}

export function visibleNavPages(workspace: Workspace, role: string, capabilities: readonly string[]): PageDef[] {
  return navPagesOf(workspace).filter((page) => capabilityHeld(role, capabilities, page.capability))
}

export function navGroupsFor(workspace: Workspace, role: string, capabilities: readonly string[]) {
  const pages = visibleNavPages(workspace, role, capabilities)
  return NAV_GROUPS[workspace]
    .map((title) => ({ title, pages: pages.filter((page) => page.nav?.group === title) }))
    .filter((group) => group.pages.length > 0)
}

export function resolveLandingPath(workspace: Workspace, role: string, capabilities: readonly string[]): string {
  const visible = visibleNavPages(workspace, role, capabilities)
  if (visible.length > 0) return visible[0].path
  return WORKSPACE_META[workspace].noAccessPath
}

export function navOwnerOf(page: PageDef | null): PageDef | null {
  if (!page) return null
  if (page.nav) return page
  if (page.belongsTo) return pageById.get(page.belongsTo) ?? null
  return null
}

export function pageCanAccess(page: PageDef, role: string, capabilities: readonly string[]): boolean {
  return capabilityHeld(role, capabilities, page.capability)
}

export const ADMIN_NO_ACCESS_PATH = WORKSPACE_META.admin.noAccessPath
export const TUTOR_NO_ACCESS_PATH = WORKSPACE_META.tutor.noAccessPath
export const RECRUIT_NO_ACCESS_PATH = WORKSPACE_META.recruit.noAccessPath
