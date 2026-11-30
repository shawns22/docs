# task-01.10 任务规格：新任务管理视图详情按钮跳转执行情况

> 状态：✅ 已闭环（2026-11-30）
> 提交 hash：前端 b521c2b + 后端 889be0c4 + docs 8d36245

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## §0a 上游依据

- 看板：新增 §4.1 未处理任务 task-01.10 行（承接：前端+后端）
- 相关代码文件：
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（新视图，路由名 `TaskFileManagement`）
  - 前端 `src/renderer/src/pages/task/TaskListPage.vue`（旧视图，路由名 `TaskList`，`openDetail` 可复用）
  - 前端 `src/renderer/src/pages/task/TaskDetailPage.vue`（详情页，props 需 `taskId`，内含执行情况树 `TaskResultTree`）
  - 前端 `src/renderer/src/router/routes.js`（`TaskDetail` 路径 `tasks/:taskId`）
  - 前端 `src/renderer/src/api/task/taskFile.js`（`fetchFilePage` 调用 `/task-files/page`）
  - 后端 `/task-files/page` 接口及其返回 `items` 字段

## §0b 接手的前置问题

- 无前置问题（新任务，看板 §4.1 为空，此为首个新增 task）

## §1 任务目标

- **做什么**：新的任务管理视图（`TaskFileManagementPage`）表格列「规则详情」→「详情」按钮，点击后跳转到具体任务的执行情况页面（复用 `TaskDetailPage`），功能等同于旧任务视图（`TaskListPage`）右键「查看详情」→ `openDetail` 跳转 `TaskDetail`。
- **什么算成**：在新视图点击表格行的「详情」按钮，页面同页 `router.push` 到 `TaskDetail`（`tasks/:taskId`），带上该行 `taskId`，成功显示执行情况（判读状态/进度/规则结果树等）；`npm run lint` 0 errors、`npm run build` EXIT=0，后端 `/task-files/page` 返回的 `items` 含 `taskId` 字段；人工眼验通过。
- **本任务不碰什么**：不改旧视图 `TaskListPage` 现有逻辑；不改 `TaskDetailPage` 内部展示内容（复用即用）；不改右键菜单「查看详情」（用户本轮未要求）。

## §1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 后端补充 taskId 字段 | `/task-files/page` 返回的 `items` 每项补充 `taskId` 字段 | 后端接口返回含 taskId | 接口实测贴出 `items[0].taskId` 有值；后端 compile EXIT=0 | §5、§6 |
| F2 | 前端详情按钮跳转 | 新视图表格列「详情」按钮改为 `router.push({name:'TaskDetail', params:{taskId: row.taskId}})` | `TaskFileManagementPage.vue` 改动 | 点击详情按钮跳转到执行情况页；前端 lint/build EXIT=0；人工眼验 | §5、§6 |
| F3 | 验证与提交 | 编译+lint+build+人工眼验，单任务提交，回填看板 | commit hash + 看板 §4.1/§1 计数 | 所有验证绿，提交 hash 回填 spec/tasks/看板 | §6、§C6~C8 |

> 涉及 UI 行为的流程，其验收判据必须标注「（人工眼验）」；`npm run lint` / `npm run build` 全绿不等于界面行为正确。

## §2 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求（2026-11-30） | 新任务管理视图点击详情按钮跳转执行情况，同旧视图右键查看详情；界面复制之前的 | 新视图 `runCtxOp('detail')` 是预留入口（未实现）；表格列「详情」当前是 `openRuleModal` 弹规则清单；旧视图 `openDetail` 跳转 `TaskDetail` | 表格列「详情」按钮改为同页跳转 `TaskDetail`，传 `row.taskId`；复用 `TaskDetailPage` 页面 |
| 决策 D1~D4（见 §3） | — | — | 见 §3 |

## §3 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 详情入参：`taskId` 从哪里来 | 新视图行无 taskId 只有 dataId | **后端给 `/task-files/page` 返回的 `items` 补充 `taskId` 字段**，新视图传 `row.taskId` |
| D2 | 哪个详情入口改 | 右键「查看详情」/ 表格列「详情」/ 都改 | **表格列「规则详情」→「详情」按钮**（`openRuleModal` 处）改为跳转执行情况 |
| D3 | 跳转展示方式 | 同页 router.push / 弹窗 / 新开标签页 | **同页 `router.push` 跳转 `TaskDetail`**（和旧视图 `openDetail` 一致） |
| D4 | 任务编号 | task-02 / task-01.10 / 其他 | **task-01.10**（沿用看板现有 task-01.x 格式，用户指定） |

## §4 实施范围

- **后端（`backend/flight-platform-app`）**：`/task-files/page` 接口返回的 `items` 每项补充 `taskId` 字段（字符串，无任务时 null）；具体改动 `business/task/controller/response/TaskFileItem.java` 新增 `taskId` 字段，`business/task/service/TaskFileQueryService.java` `toItem()` 方法把 `latestCompletedTaskId` 设进 item
- **前端（`frontend/flight-platform-frontend`）**：
  - `src/renderer/src/pages/task/TaskFileManagementPage.vue`：表格列「详情」按钮 `@click` 从 `openRuleModal(row)` 改为 `router.push({ name: 'TaskDetail', params: { taskId: row.taskId } })`（需导入 `useRouter`，并保留 `judgeStatus !== 'judged'` 时的禁用/提示逻辑）
- **过程稿**：`docs/Tasks/task-01.10/spec.md`、`docs/Tasks/task-01.10/tasks.md`
- **看板**：`docs/TASK-BOARD.md` §4.1 新增 task-01.10 行，§1 未处理计数 0→1；收口时移至 §2 并补 hash

非本次实施范围（不碰）：`TaskListPage.vue`、`TaskDetailPage.vue` 内部展示、右键菜单「查看详情」、ICD/绘图/模板等其他模块。

## §5 关键行为契约

- 新视图表格行点击「详情」时，先校验 `row.taskId` 存在，缺失则提示并不跳转（参考旧视图 `if (!row?.taskId) return`）。
- 跳转方式：同页 `router.push({ name: 'TaskDetail', params: { taskId: row.taskId } })`，离开当前任务管理页面，由 `TaskDetailPage` 按 `taskId` 通过 `getTaskDetailAPI(taskId)` 加载并渲染执行情况。
- 按钮禁用语义保持：`row.judgeStatus !== 'judged'` 时禁用并给予提示（当前已有该逻辑，保留）。
- 后端 `/task-files/page` 返回的 `items` 数组每项必须含 `taskId` 字段，且类型与雪花 ID 一致（字符串，不转 Number）。

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 后端编译 | `cd backend/flight-platform-backend && mvn -o -pl flight-platform-app -am compile` | `EXIT=0` |
| 后端接口实测 | 启动后端，`curl /task-files/page`，贴出响应片段 | `items[0].taskId` 有值，非空 |
| 前端 lint | `npm run lint` | `EXIT=0`，0 errors |
| 前端 build | `npm run build` | `EXIT=0` |
| 人工眼验 | 新视图点击表格行「详情」按钮 | 同页跳转到 `TaskDetail`，显示该任务执行情况（判读状态/进度/规则结果树） |

## §7 风险

- 后端 `taskId` 字段名与前端预期不一致（如返回 `task_id` 驼峰/蛇命名不一），需前后端对齐，否则 `row.taskId` 为 undefined 跳转失败。⇒ 实施时先接口实测确认字段名。
- `TaskDetailPage` 对 `taskId` 为 dataId 或非任务主键时的加载行为未知，需接口实测确认 `getTaskDetailAPI` 能按传入的 `taskId` 查到数据。

## §8 待澄清项

- 无（D1~D4 已用户拍板）

## §9 实施后差异

- 前端 TaskFileManagementPage.vue：表格列「详情」按钮从 openRuleModal(row) 改为 router.push({ name: 'TaskDetail', params: { taskId: row.taskId } })；导入 useRouter，setup 加 const router = useRouter()；保留 judgeStatus != 'judged' 禁用逻辑
- 后端 TaskFileItem.java：新增 taskId 字段（String，无任务时 null）
- 后端 TaskFileQueryService.java toItem()：把 latestCompletedTaskId 设进 item
- 提交：后端 889be0c4，前端 51a7232，docs 本次提交
