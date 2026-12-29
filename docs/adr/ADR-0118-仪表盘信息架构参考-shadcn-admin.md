# 仪表盘信息架构参考 shadcn-admin

背景：上一轮 ADR-0117 完成了 UI 轻量化、实色主按钮、8px 卡片与小组件收敛，但四个角色的工作台仍各自为政：学员页是卡片 + 全宽图表，讲师页只有一张列表卡，管理员页是两组快捷链接和一张统计摘要，招聘页只有账号卡。本轮参考 `shadcn-admin` 的 Dashboard 布局，统一四个工作台的信息架构与视觉节奏。

决策：

- 只借鉴 `shadcn-admin` 的**信息架构与版式节奏**，不引入 React、shadcn/ui、TanStack、Recharts 等运行时或依赖，也不复制其代码。继续使用现有 Vue 3 + Element Plus 封装层与 ADR-0117 的 token。
- 统一页面骨架：页头只保留标题与主操作（`UiPageHeader`）；其下是 4 列真实 KPI（`UiStatCard`，移动端 2 列）；主体是 7 列栅格的主次分栏（主分析/主列表 4 列 + 次要列表/排名 3 列，移动端堆叠）；需要时补一个全宽列表面板。每页只保留一个主要 CTA。
- 新增共享件：`DashboardPanel`（`UiCard` 的扁平面板封装，标题/说明/操作插槽）、`DashboardList`（真实 `RouterLink` 行或只读行，支持图标、状态徽章、数值、空态）、`DashboardBarList`（把真实数值按最大值归一化为水平条，不引入图表库）。旧的 `QuickCard` 在迁移完成后删除。
- 学员工作台：页头 + 4 KPI（学习时长/活跃天数/日均学习/进行中课程）+ `学习趋势` 与 `进行中的课程` 分栏 + `最近学习`。保留 `useAsyncPage` 三路并行与 `useRoleDashboard` 的取数/写回/绘图职责，不改变既有 `overviewStats` 与 `continueLearning` 语义。
- 讲师工作台：页头 + 4 KPI（课程/章节/学员/已认领）+ `我的课程` 与 `学员分布` 分栏。所有聚合都来自 `tutorApi.getCourses` 分页读取的真实课程字段；超过读取上限时显示实际已载入数量，不把部分数据说成全量。
- 管理员工作台：保留 `AdminDashboard` 名称、`adminNav` 能力过滤与 `Statistics` 权限门槛。有统计权限时显示 KPI + `课程学习热度`（`course_stats` 按 `study_count` 排序）；`审核处理` 与 `常用管理` 始终作为独立快捷面板存在，不因统计请求失败而消失。
- 招聘工作台：删除低价值账号卡；用现有 API 展示 4 KPI（简历库/待同意申请/已同意申请/我的职位）与 `最近联系申请` / `最近公开简历` 两个列表。状态文案只走 `describeContactRequest` / `contactBadge`，不裸写状态字符串；申请计数超过分页上限时显示实际已载入数量。
- 所有数值必须来自真实接口或真实字段的求和/计数/排序；不照搬参考项目里的环比、虚构收入、占位 Tab 或假列表。加载/空/错误/重试继续走 `UiAsyncSection` / `UiSkeleton` / `UiEmptyState` / `UiErrorState`，新增行链接保持真实 `RouterLink` 语义。

不改变：后端 API、DTO、迁移、路由名、能力码、主题 token 与既有前端依赖；本地联调不把样例数据、临时凭据或截图写入仓库。
