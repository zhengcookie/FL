// 管理工作台的管理 API 类型：响应别名来自后端生成物，入参为手写契约。
import type { TrainingCategoryFilter } from './training'
import type {
  AIConfigDTO,
  AdminCourseDetailDTO,
  AdminOverviewDTO,
  AdminStatisticsDTO,
  AuditLog,
  ChapterDTO,
  CourseDTO,
  CoursePageResult,
  CourseStatDTO,
  DeleteChapterResult,
  DeleteCourseResult,
  FeatureBindingDTO,
  GenTaskStatus,
  HrwaiUserCreatedDTO,
  HrwaiUserPageResult,
  HrwaiUserSummary,
  ProfileChangeRequestDTO,
  ProfileChangeRequestPageResult,
  RecruiterCreatedDTO,
  RecruiterListItem,
  RecruiterListResult,
  RecruiterPasswordResetResult,
  RecruiterUpdatedDTO,
  StatusResultDTO,
  TutorDTO,
  TutorDeletedDTO,
  TutorListDTO,
  TutorRegisterResultDTO,
  TutorRoleDTO,
  TutorRoleListDTO,
} from './generated/admin'

export type {
  AIConfigDTO as AIConfig,
  AdminCourseDetailDTO as AdminCourseDetail,
  AdminOverviewDTO as AdminStatisticsOverview,
  AdminStatisticsDTO as AdminStatistics,
  AuditLog as AuditLogItem,
  ChapterDTO as AdminChapter,
  CourseDTO as AdminCourseItem,
  CoursePageResult as AdminCoursePageData,
  CourseStatDTO as AdminCourseStat,
  DeleteChapterResult as AdminChapterDeleteResult,
  DeleteCourseResult as AdminCourseDeleteResult,
  FeatureBindingDTO as FeatureBinding,
  GenTaskStatus as GenerateTask,
  HrwaiUserCreatedDTO as HrwaiUserCreated,
  HrwaiUserPageResult as HrwaiUserPageData,
  HrwaiUserSummary as HrwaiUser,
  ProfileChangeRequestDTO as ProfileChangeRequest,
  ProfileChangeRequestPageResult as ProfileReviewPageData,
  RecruiterCreatedDTO as AdminRecruiterCreated,
  RecruiterListItem as AdminRecruiter,
  RecruiterListResult as AdminRecruiterPageData,
  RecruiterPasswordResetResult as AdminRecruiterPasswordResetResult,
  RecruiterUpdatedDTO as AdminRecruiterUpdated,
  StatusResultDTO as AdminStatusResult,
  TutorDTO as AdminTutor,
  TutorDeletedDTO as AdminTutorDeleteResult,
  TutorListDTO as AdminTutorPageData,
  TutorRegisterResultDTO as AdminTutorCreated,
  TutorRoleDTO as AdminTutorRole,
  TutorRoleListDTO as AdminTutorRoleList
}

// ===== 入参（query / body）—— 不生成，ADR-0048 决策 3 =====

export interface AdminHrwaiUsersQuery {
  page?: number
  page_size?: number
  keyword?: string
}

export interface CreateHrwaiUserPayload {
  phone: string
  password: string
  account?: string
  username?: string
  email?: string
  company?: string
}

export interface UpdateHrwaiUserPayload {
  username: string
  email?: string
  company?: string
  status: number
}

export interface AdminTutorsQuery {
  page?: number
  page_size?: number
  keyword?: string
}

export interface AddTutorPayload {
  username: string
  password: string
  name: string
}

export interface GenerateContentPayload {
  course_id?: number
  chapter_ids?: number[]
}

export interface ProfileReviewsQuery {
  status?: string
  page?: number
  page_size?: number
}

export interface AuditLogsQuery {
  page?: number
  page_size?: number
  actor_id?: number
  role?: string
  keyword?: string
}

export type AIReasoningEffort = AIConfigDTO['reasoning_effort']

export interface CreateAIConfigPayload {
  name: string
  api_key: string
  base_url: string
  model: string
  description?: string
  reasoning_effort?: AIReasoningEffort
  /** null / 省略 = 用服务商默认 */
  temperature?: number | null
}

export interface UpdateAIConfigPayload {
  name: string
  api_key?: string // 留空表示不修改
  base_url: string
  model: string
  description?: string
  reasoning_effort?: AIReasoningEffort
  /**
   * 三态，后果不同：
   *   省略键 → 不改；给数 → 设值；给 null → 清空回服务商默认。
   * 想「清空」必须显式传 null，写成 undefined 会被当成「不改」。
   */
  temperature?: number | null
  is_active?: boolean
}

export interface AdminCoursesQuery {
  page?: number
  page_size?: number
  keyword?: string
  credential_id?: number
  specialty_id?: number
  level_id?: number
  category_id?: TrainingCategoryFilter
  status?: number
  filter?: 'hot' | 'featured' | 'all'
}

export interface CoursePayload {
  category_id?: number
  name?: string
  description?: string
  cover_image?: string
  duration?: number
  status?: number
  // ===== 培训目录扩展（LH-27/28，字段与后端 applyCourseTrainingFields 对齐）=====
  credential_id?: number | null
  specialty_id?: number | null
  level_id?: number | null
  theory_hours?: number
  practice_hours?: number
  prerequisite_course_ids?: number[]
  certificate_template_id?: number | null
  sort_order?: number
  is_hot?: boolean
  is_featured?: boolean
  // 积分兑换价（#2447）：≥1 的整数为定价；null = 清空（免费）；未携带 = 保留现状。
  points_price?: number | null
  // 课程主类型（#2760）：video | illustrated。创建必填；编辑未携带 = 保留原值。
  // 内容级互斥：一门课的章节内容必须与它同质（后端两张写面都拦）。
  course_type?: CourseType
}

// CourseType 课程主类型的两个取值（#2760）。
// 与后端 model.CourseTypeVideo / model.CourseTypeIllustrated 逐字一致。
export type CourseType = 'video' | 'illustrated'

export interface ChapterPayload {
  title: string
  content?: string
  content_type?: string
  file_url?: string
  description?: string
  duration?: number
  order_num?: number
}

export interface AdminRecruitersQuery {
  page?: number
  page_size?: number
  keyword?: string
}

export interface AddRecruiterPayload {
  username: string
  password: string
  company_name: string
  credit_code: string
  business_scope: string
  contact_name: string
  contact_phone: string
  contact_email: string
  wechat?: string
}

/** 角色写面入参（#1621）：能力键由页面按资源域勾选后原样提交，后端按 authz 能力表收口。 */
export interface AdminRolePayload {
  name: string
  remark?: string
  capabilities: string[]
}

/** 讲师角色入参（#2599 E7）：能力键只收讲师侧 7 键。 */
export interface AdminTutorRolePayload {
  name: string
  remark?: string
  capabilities: string[]
}

/** 管理员账号写面入参（#1632）：role_id 省略或 0 = 先建号、后挂角色（未授权即什么都看不到）。 */
export interface AdminAccountPayload {
  username: string
  name: string
  password: string
  role_id?: number
}

/** 讲师课程分配（#2597 D4）：抽屉的「已分配」数据源 */
export interface AdminTutorCourseAssignment {
  course_id: number
  course_name: string
  /** self = 讲师自助认领；admin = 管理员代分配 */
  source: 'self' | 'admin'
  created_at: string
}

export interface AdminTutorCourseAssignmentList {
  course_ids: number[]
  items: AdminTutorCourseAssignment[]
}

/** 批量分配 / 移除结果：applied = 本次真改动的行数，skipped = 已是目标状态的行数 */
export interface AdminTutorCourseAssignResult {
  applied: number
  skipped: number
}
