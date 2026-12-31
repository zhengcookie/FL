# 按改动类型选检查（移动端）

> 这是**本地选检查的路线图**，不是新门禁。合并与发版判据仍看移动端 [`AGENTS.md`](../../AGENTS.md) 八步执行单与 [`training-app/叉车维修培训学员端跨端应用/docs/adr/0008-移动端验收门与证据.md`](../adr/0008-移动端验收门与证据.md)、[`training-app/叉车维修培训学员端跨端应用/docs/adr/0043-真机门降级常态化与发版冒烟（2026-10-23 裁定）.md`](../adr/0043-真机门降级常态化与发版冒烟（2026-10-23 裁定）.md)。命令与脚本是执行口径；门读数原样进 PR。

## 任务档位（先定档，不降门）

| 档 | 适用与做法 |
| --- | --- |
| 轻量 | 文案、样式、小修、可直接定位的简单 Bug：直接定位、修改、验证命中项，不默认完整架构分析或重技能 |
| 标准 | 普通功能：简短确认需求与相关约束，修改并跑相关测试；只查受影响模块 |
| 完整 | 架构 / 跨模块 / 公共接口 / 核心契约：完整影响分析、风险评估与必要的全面验证 |

按实际影响自动选档，不默认完整；拿不准先标准，影响扩大即升级。档位只定分析、审查、技能深度，**不是检查豁免**：八步、人验、页面观测、构建 / 测试命中项与 CI 仍按本表及原真源，不拿他档绿灯顶替。纯文案等确不触运行时面才按本表对应行轻量验证。

## 按需加载与任务状态

- 先看命中行与邻近代码。动到对应模块才读模块规则，场景触发才取专项技能（[`ai-workflow.md`](ai-workflow.md)「按档位取技能」），改到相关契约才定向查 ADR / 历史设计；不整读文档、ADR、审计或技能。大文件 / 日志定向读片段与必要错误，已提供且未变的常驻规则不重读。
- 同一任务不复读未变文件、不重搜或重析已确认结论；已绿检查只在同一 head、输入与产物仍有效时复用。跨阶段在会话任务记录或 todo 留一份短状态：**已读与结论 · 已改 / 已跑检查与读数 · 待解 / 下一步**；不建台账，不逐轮重讲项目全貌。

## 先看改了什么

| 你正在做什么 | 先做什么 | 失败先看哪里 |
| --- | --- | --- |
| 改页面、样式或交互 | 按[八步执行单第 2–4 步](../../AGENTS.md#八步执行单)做编译诊断、目标端页面观测、变更测试和构建检查。改交互要在目标端实际操作。 | 编译报错看 `HX_RUN` 输出。页面不对时，记录运行端、页面和操作；打不开目标端就写 `BLOCKED` 及原因。测试失败看下方日志。 |
| 改逻辑、校验或状态 | 先跑 `npm run test:unit:changed`。确认受影响的行为套件确实执行；命中运行时面时，交付前仍按执行单补构建。 | 先看 `TEST_UNIT_CHANGED_RESULT` 和 `TEST_BEHAVIOR_CHANGED_RESULT` 的 `status=`、`log=` 与 `summary=`。 |
| 准备交付 | 按[八步执行单第 4–7 步](../../AGENTS.md#八步执行单)核对适用的构建、验收证据和 PR 预检。全量测试看对应提交的 `ci-summary`，不在本机重复跑。实际发版另按[仓库发布流程](../../../../docs/agents/release.md)。 | 构建失败看对应命令的读数和日志。CI 失败看 `ci-summary` 指出的作业。预检失败先补它点名的项目，不先开 PR。 |

在移动端工程根运行 npm 命令。增量测试有失败摘要时先看读数行的 `summary=`；否则打开 `log=` 指向的原始日志。`planned=0`、`status=incomplete` 或 `status=partial` 都不能当成全过。如果选测阶段就退出、没有结果行，先看终端的取改动或算子集报错。

| 改动类型 | 本地先做什么 | 不能拿什么替代 |
| --- | --- | --- |
| 运行时代码（`.uvue` / `.uts` 等） | 改代码时按需 `npm run hx:compile-only` 拿编译期诊断；做完跑 `npm run test:unit:changed`（接线全量 + 行为受影响子集）；再 `npm run build:kotlin-all`；命中三份 json / 新增页 / 模块手术再加 `npm run build:compile`（先清缓存） | 只跑单测或只编译都不能证明目标端行为对 |
| 页面模板 / 样式 / 视觉 / 交互状态 | 同上一行的编译与测试；**PR 前在目标运行端看真实页面**：显示类看页面，交互类必须实操；做不了才写 `页面观测：BLOCKED（原因）` | 编译成功、截图、仿真机或单测不能替代目标端页面观测；页面观测也不是自动门禁 |
| 纯逻辑 / 规则（`.uts` 工具函数、校验、状态归约） | 受影响行为子集必须真跑到，防止选错 config 变成 0 套件；按改动面补编译/构建 | 全量 CI 绿不能替本地受影响的测试；`planned=0` 不是绿 |
| 三份 json / 新增页 / 模块手术 | 第 4 步的 `build:compile` 全量编译；清缓存后再取读数；按需补 `test:unit:changed` 与 `build:mp-weixin-buildonly` | 增量 `build:kotlin-all` 退出码 0 不代表全量产物是新的 |
| 小程序构建 / 资源配置 / 图片与 `static/` | 需要时 `npm run build:mp-weixin-buildonly` 拿 `mainBytes=`；动图前读 [`image-assets.md`](image-assets.md)「动图前必读」；全包看 `node scripts/mp-asset-bytes.mjs` 的 `ALL_PACKAGES bytes=` | buildonly 是可选诊断，不是门、不产截图、不替代真机；单包 `mainBytes=` 不等于 200 K 合计线达标 |
| 设备能力 / 平台兼容（指纹、运行时权限、真机上传、厂商 ROM、条件编译） | 目标真机实跑；发版前按 [`training-app/叉车维修培训学员端跨端应用/docs/adr/0043-真机门降级常态化与发版冒烟（2026-10-23 裁定）.md`](../adr/0043-真机门降级常态化与发版冒烟（2026-10-23 裁定）.md)「发版冒烟固定人工场景清单」全做 | 仿真机抓不到生物识别、权限弹窗、厂商 ROM、真机上传；网页端或其他平台不能替代目标端；PR 不要求能力面人签 |
| 纯文档 / 测试 / 脚本 / CI 配置（不动运行时面） | 跑与改动接线相关的测试；文档分层改动至少跑 [`agentsLayeringContract.test.js`](../../utils/agentsLayeringContract.test.js)、[`hxRunContract.test.js`](../../utils/hxRunContract.test.js)、[`agentsResidentBudget.test.js`](../../utils/agentsResidentBudget.test.js)；纯文案至少查链接与引用 | 不触发页面观测 / Kotlin 构建不等于免验证；不伪造门读数；非运行时面 PR 可自行合并，例外通道仍由人合 |

## CI 实际会做什么

- 变更检测把 `training-app/**` 或 `.github/workflows/**` 标为 `mobile=true`；`mobile-test` 随之跑全量两腿：`jest.config.unit.js`（接线）×2 分片 + `jest.config.behavior.js`（行为）×4 分片，再由 `ci-summary` 汇总。真相在 [`.github/workflows/ci.yml`](../../../../.github/workflows/ci.yml) 的 `mobile-test`。
- CI 不按上表逐项选跑，也不会因为「只改了 md」而跳过 `mobile-test`。上表只用于本地施工与取证；`ci-summary` 才是合并必检读数。
- 全量 `test:unit:gate` 本机不跑，读数引 CI；本地入口是 `test:unit:changed`。`style:loop` 本机未验证，不作默认。编译、页面观测、真机实测三者不能互替；按需读 [`dev-loop.md`](dev-loop.md)「三层节奏与两个入口」。
