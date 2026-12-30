# 管理工作台（workbench）

管理端、讲师端、招聘端的 React + shadcn-admin 实现。三个工作区共用一个应用，按访问主机切换；学员端与 AI 工作台仍在仓库 `frontend/` 的 Vue 应用。设计决策见 ADR-0120。

## 本地运行

```bash
cd workbench
cp .env.example .env.local
npm ci
npm run dev        # http://admin.localhost:5174 / mentor.localhost:5174 / recruit.localhost:5174
```

开发服务器默认端口 5174，把 `/api` 代理到 `http://127.0.0.1:18080`（后端容器宿主端口，或本地可用 8080 自行改 Vite 配置）。本地 hosts 需要 `admin.localhost`、`mentor.localhost`、`recruit.localhost`。

常用命令：

```bash
npm run typecheck  # tsc -b
npm run lint       # ESLint
npm test           # Vitest
npm run build      # vite build && tsc -b
npm run preview
```

仓库根 `make workbench-check` 会顺序执行 typecheck 与单测；`make workbench-dev`、`make workbench-build` 等目标见 `Makefile`。

## 主机与工作区

| 主机 | 工作区 | 角色 | 默认落点 |
| --- | --- | --- | --- |
| `admin.*` | admin | `admin` | `/admin/dashboard`（无能力时 `/admin/no-access`） |
| `mentor.*` | tutor | `tutor` | `/training/tutor` |
| `recruit.*` | recruit | `recruiter` | `/recruit` |

- 登录：`/auth/admin-login`、`/auth/tutor-login`、`/auth/recruiter-login`；会话以 `/auth/me` 为准。
- access token 存在 `localStorage` 的 `token` 键；refresh 只在 httpOnly Cookie 中，JS 不读取/不落盘。
- 旧入口 `/tutor`、`/dashboard` 会在启动时归一化；不同工作区之间用 `auth_token` 一次性参数交接，地址栏消费后立即移除。
- `/auth/me` 的角色是身份权威；主机角色不符会回本主机登录页并给出提示。权限位来自后端：admin 走 `/admin/me/capabilities`，tutor 走 `/tutor/me/capabilities`，recruiter 读静态授权表。

## 目录约定

- `src/features/<workspace>/<domain>/`：页面、局部组件、hooks 与 `registry.ts`。
- `src/api/`：后端契约类型（`generated/`）与按域请求包装；与旧 Vue 端保持同一后端接口。
- `src/contracts/authz.gen.ts`：后端能力表的生成物。
- `src/config/pages.ts`：页面、路径、导航与能力位的唯一清单。
- `src/app/`：启动、路由守卫、页面懒加载注册、权限与工作区。
- `src/components/ui/`：shadcn 源码组件；共享业务组件在 `src/components/`。
- `src/routes/`：TanStack Router 文件路由；由 `config/pages.ts` 生成，路径与页面 id 一一对应。

## 页面接入

每个页面文件导出具名组件；业务域的 `registry.ts` 将其映射为页面 id 的懒加载组件，例如：

```ts
import { lazy } from 'react'
import type { LazyExoticComponent, ComponentType } from 'react'
export const adminUsersRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  HrwaiUserManage: lazy(() => import('./users-page').then((m) => ({ default: m.UsersPage }))),
}
```

路由文件与 `config/pages.ts` 已按页面 id 建好，不要再新增或重命名路由文件。页面清单与 `PAGE_COMPONENTS` 的一致性由 `src/app/page-registry.test.ts` 锁定。

## 类型与数据

- 查询/变更用 `@tanstack/react-query`；错误文案用 `apiErrorMessage`，状态码用 `apiErrorStatus`。
- 写操作成功后失效相关 query；破坏性操作使用 `ConfirmDialog`，提示用 `sonner`。
- 列表页使用 `DataTable` + `PaginationBar`；筛选与分页用 `useListState` 放 URL。
- 路由参数用 `useParams({ strict: false })`。页面守卫已由 `_authenticated` 与能力清单统一处理。
- 不新增后端接口；只使用 `src/api` 中现有包装或后端已注册的端点。
- 敏感文件（简历 PDF、章节 PPT 等）通过带认证的请求取 Blob 后使用 object URL；不要用裸 `<a href>`。
- 不引入 Vue / Element Plus / Ui* 代码，不直接复用旧页面组件。
- 中文界面、语义化 token（`bg-card`/`text-muted-foreground`/`border` 等），不用装饰性渐变或静态阴影。
- 新增文件保持在 20KB 内（仓库 pre-commit 闸门），大页面拆局部组件。

## 生成物

以下文件不要手改：

```bash
cd backend
go run ./cmd/gen-apitypes -out-dir ../workbench/src/api/generated
go run ./cmd/gen-authz -out ../workbench/src/contracts/authz.gen.ts
```

`src/routeTree.gen.ts` 由 TanStack Router 的 Vite 插件在 dev/build 时生成，也不要手改。

## 部署

- 独立静态服务：`workbench` 容器，镜像 `WORKBENCH_IMAGE`（默认 `forklift-workbench:latest`），宿主机 `127.0.0.1:18082`；nginx 负责 SPA 回退与静态缓存，API 不进本容器。
- 生产网关把 `admin.` / `mentor.` / `recruit.` 三子域的 SPA 反代指向 18082，`/api/` 仍指向 backend；`training.` / `ai.` 继续走旧的 18081 `frontend`。
- 发布前可用 `docker compose -f deploy/docker-compose.prod.yml config -q` 校验；网关切换与回退见 `deploy/README.md`。

## 已知边界

- 发布端 Markdown 渲染与旧 Vue 端同一组依赖（marked / KaTeX / highlight.js / DOMPurify）；UGC 场景使用 `MarkdownContent variant='safe'`。
- 文件预览支持图片、视频、PDF、PPT 幻灯片（章节页面）；Office 文档与其他类型走下载，不内嵌 docx/xlsx。
- 跨工作区不共享运行时包；公共契约只通过后端生成物和 HTTP API 对齐。
