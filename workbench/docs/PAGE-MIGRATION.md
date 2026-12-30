# 页面迁移约定

## 规格来源

每个页面的功能以 `frontend/src/pages/...` 下的同名 Vue 页面及其引用的局部组件、composables、api 模块为准。要逐项核对字段、按钮、筛选、分页、批量动作、状态词与权限分支。不是重画一个类似页面。

## 新应用约束

- 只写 React + shadcn/ui；不允许 import Vue、Element Plus、`@/components/ui/Ui*` 或旧页面。
- 页面在 `workbench/src/features/<group>/` 下。不得修改 `src/app/`、`src/config/`、路由文件、共享组件与 `package.json`；需要的局部组件放同一目录。
- 类型错误只修自己负责的文件。必须运行 `npx tsc --noEmit -p tsconfig.app.json --incremental false`。
- 页面用 `registry.ts` 的懒加载映射接入，只编辑自己 group 的 registry。
- 单文件不超过约 20KB；大页面拆 hooks、子组件、类型文件。

## 已有基础设施

- 数据层：`src/api/*.ts` 是后端现有包装（复制自已验证的 Vue API 层，调用方式不变）。响应类型在 `src/api/generated/`。能力常量在 `src/contracts/authz.gen.ts`。
- 请求错误：`apiErrorMessage(error)`、`apiErrorStatus(error)`、`classifyApiError(error)`。API 层不弹全局 toast，写操作由页面 `toast.success/error`。
- 查询：`@tanstack/react-query`；列表式组件可用 `useQuery` + `keepPreviousData` 语义（`placeholderData: (previous) => previous`）。
- 页面壳：`Page`、`PageHeader`（`@/components/page`）、`SectionCard`。
- 列表：`DataTable`（`@/components/data-table`）+ `PaginationBar`（`@/components/pagination-bar`）+ `useListState`（`@/hooks/use-list-state`，page/page_size/筛选在 URL 上，`setParams` 重置页码）。
- 状态：`StatusBadge`（`@/components/status-badge`，tone：success/info/warning/danger/neutral）、应用投递 `@/utils/applicationStatus`、联络授权 `@/utils/contactRequestStatus`。
- 状态反馈：`EmptyState`、`PageError`、`TableSkeleton`、`FullPageLoader`（`@/components/feedback-states`）。
- 对话框：首页 `ConfirmDialog` 用于破坏性确认；创建/编辑用 shadcn `Dialog` 或 `Sheet`（均必须有可见 Title）。
- 表单：`react-hook-form` + `zod` + `@/components/ui/form`。
- 上传/预览：`MarkdownEditor`（CodeMirror，可给 `onUploadImage`）、`MarkdownContent`（`variant='safe'` 用于论坛等 UGC；`plainLinks` 让链接只显示文本）、`FilePreview`、`uploadTutorImage`（Vditor 兼容的章节图片上传）、`tutorFileApi.uploadFileInChunks`（断点分片上传）。
- 通知：`sonner`；路由与权限已由 `_authenticated` 统一守卫，页面无需再写角色/能力判定，除非页面内按钮有更细的服务端行为。
- UI：`@/components/ui/*` 的 shadcn 组件（Button, Input, Textarea, Select, Tabs, Dialog, Sheet, AlertDialog, Switch, Checkbox, Table, Card, Badge, DropdownMenu, Popover, Tooltip, Breadcrumb, Chart, Empty, InputGroup, Item, Spinner 等）。语义色 token，中文界面。
- 跨工作区链接用 `AppLink` 或普通 `<a>`；页面内跳转到别的页面用 `AppLink`。

## 页面实现要求

- 保留旧页面的所有主要字段、操作、状态与业务文案；可以重新组织布局，但不能只做只读展示。
- 列表页必须真实请求接口；加载、空、错误（带重试）、成功四态齐全。分页页用 URL 上的 page/page_size。
- 表单提交成功后失效相关 query 并关闭弹层；错误显示后端 `message`。
- 删除、驳回、下架等破坏性操作用 `ConfirmDialog`；必须输入原因的保留原因字段。
- 日期用 `formatDateTime`/`formatDate`，文件大小用 `formatFileSize`。
- 不要新增假数据、虚构统计或未实现的按钮。
- 所有图片/文件 URL 经 `resolveFileUrl`。
- 不做全局状态复制；服务端数据全部走 Query。
- 页面/区块不写静态功能清单、上手说明或营销文案；只保留动态计数、筛选状态、校验/权限/错误信息、危险操作后果，以及上传限制、审核快照等必要约束。
- 优先用现成 shadcn 原语（`Card`、`Chart`、`Item`、`Empty`、`InputGroup`、`Spinner`、`Breadcrumb` 等）组合；不要新造统计卡、列表条目、空态或加载组件。侧栏用 `Sidebar` 的 `floating` 变体，顶栏路径用 `Breadcrumb`。

## 页面 ID 与文件归属

### adminUsersRegistry（`src/features/admin/users/registry.ts`）

| 页面 id | 文件 | 导出组件 | 参考 Vue |
| --- | --- | --- | --- |
| HrwaiUserManage | `users-page.tsx` | UsersPage | pages/admin/HrwaiUserManage.vue |
| TutorManage | `tutors-page.tsx` | TutorsPage | pages/admin/TutorManage.vue、TutorCourseAssignDrawer.vue、TutorRolePanel.vue |
| RecruiterManage | `recruiters-page.tsx` | RecruitersPage | pages/admin/RecruiterManage.vue |
| AdminRoleManage | `roles-page.tsx` | AdminRolesPage | pages/admin/RoleManage.vue |
| AdminAccountManage | `accounts-page.tsx` | AdminAccountsPage | pages/admin/AccountManage.vue |
| ProfileReview | `profile-review-page.tsx` | ProfileReviewPage | pages/admin/ProfileReview.vue |

### adminTeachingRegistry（`src/features/admin/teaching/registry.ts`）

| 页面 id | 文件 | 导出组件 | 参考 Vue |
| --- | --- | --- | --- |
| CourseCatalog | `course-catalog-page.tsx` | CourseCatalogPage | pages/admin/CourseCatalog.vue、components/admin/CourseCatalog*.vue |
| PositionManage | `positions-page.tsx` | PositionsPage | pages/admin/PositionManage.vue |
| CredentialManage | `credentials-page.tsx` | CredentialsPage | pages/admin/Credentials.vue |
| QuestionReview | `question-review-page.tsx` | QuestionReviewPage | pages/admin/QuestionReview.vue |
| ChapterReview | `chapter-review-page.tsx` | ChapterReviewPage | pages/admin/ChapterReview.vue |

### adminOpsRegistry（`src/features/admin/ops/registry.ts`）

| 页面 id | 文件 | 导出组件 | 参考 Vue |
| --- | --- | --- | --- |
| ForumManage | `forum-page.tsx` | ForumManagePage | pages/admin/ForumManage.vue |
| ContributionManage | `contributions-page.tsx` | ContributionManagePage | pages/admin/ContributionManage.vue |
| AdminFaqManage | `faq-page.tsx` | FaqManagePage | pages/admin/FaqManage.vue |
| AdminFeedbackManage | `feedback-page.tsx` | FeedbackManagePage | pages/admin/FeedbackManage.vue |
| ContentGenerate | `content-generate-page.tsx` | ContentGeneratePage | pages/admin/ContentGenerate.vue |

### adminOverviewRegistry（`src/features/admin/overview/registry.ts`）

| 页面 id | 文件 | 导出组件 | 参考 Vue |
| --- | --- | --- | --- |
| AdminDashboard | `dashboard-page.tsx` | AdminDashboardPage | pages/admin/Dashboard.vue |
| Statistics | `statistics-page.tsx` | StatisticsPage | pages/admin/Statistics.vue |
| AuditLogs | `audit-logs-page.tsx` | AuditLogsPage | pages/admin/AuditLogs.vue |
| AdminInspection | `inspection-page.tsx` | InspectionPage | pages/admin/Inspection.vue |

### adminSystemRegistry（`src/features/admin/system/registry.ts`）

| 页面 id | 文件 | 导出组件 | 参考 Vue |
| --- | --- | --- | --- |
| ValuationConfigManage | `valuation-config-page.tsx` | ValuationConfigPage | pages/admin/ValuationConfigManage.vue |
| AISettings | `ai-settings-page.tsx` | AiSettingsPage | pages/admin/AISettings.vue |

### tutorCoursesRegistry（`src/features/tutor/courses/registry.ts`）

| 页面 id | 文件 | 导出组件 | 参考 Vue |
| --- | --- | --- | --- |
| TutorDashboard | `dashboard-page.tsx` | TutorDashboardPage | pages/tutor/Dashboard.vue |
| TutorCourses | `courses-page.tsx` | TutorCoursesPage | pages/tutor/TutorCourses.vue |
| TutorChapterManage | `chapter-manage-page.tsx` | TutorChapterManagePage | pages/tutor/ChapterManage.vue |
| TutorChapterEdit | `chapter-edit-page.tsx` | TutorChapterEditPage | pages/tutor/TutorChapterEdit.vue、useChapterEditingSession.ts |

### tutorMaterialsRegistry（`src/features/tutor/materials/registry.ts`）

| 页面 id | 文件 | 导出组件 | 参考 Vue |
| --- | --- | --- | --- |
| TutorQuestionManage | `question-manage-page.tsx` | TutorQuestionManagePage | pages/tutor/QuestionManage.vue |
| TutorQuestionCreate | `question-create-page.tsx` | TutorQuestionCreatePage | pages/tutor/QuestionCreate.vue |
| TutorQuestionTags | `question-tags-page.tsx` | TutorQuestionTagsPage | pages/tutor/QuestionTags.vue |
| TutorFileLibrary | `file-library-page.tsx` | TutorFileLibraryPage | pages/tutor/TutorFileLibrary.vue |

### recruitRegistry（`src/features/recruit/registry.ts`）

| 页面 id | 文件 | 导出组件 | 参考 Vue |
| --- | --- | --- | --- |
| RecruitDashboard | `dashboard-page.tsx` | RecruitDashboardPage | pages/recruit/Dashboard.vue |
| RecruitJobManage | `job-manage-page.tsx` | RecruitJobManagePage | pages/recruit/JobManage.vue |
| RecruitApplicationList | `application-list-page.tsx` | RecruitApplicationListPage | pages/recruit/ApplicationList.vue |
| RecruitResumes | `resumes-page.tsx` | RecruitResumesPage | pages/recruit/Resumes.vue |
| RecruitResumeDetail | `resume-detail-page.tsx` | RecruitResumeDetailPage | pages/recruit/ResumeDetail.vue |
| RecruitRequests | `requests-page.tsx` | RecruitRequestsPage | pages/recruit/MyRequests.vue |
