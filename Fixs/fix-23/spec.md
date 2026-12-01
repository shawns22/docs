# fix-23 任务规格：启动默认首页切为新任务管理视图，清理旧任务管理视图

状态：**🟡 执行中**（2026-12-01）      # 完成时改成 ✅ 并补提交 hash

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据

- `frontend/flight-platform-frontend/src/renderer/src/router/routes.js`：根路径 `/` 默认子路由 `path: ''` 指向 `TaskList`（旧视图）
- `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskListPage.vue`：旧任务管理列表视图
- `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskFileManagementPage.vue`：新任务管理多视图（树形工作区 + 列表），已投产（task-01.3）
- `frontend/flight-platform-frontend/src/renderer/src/data/layout/fastViewBarItems.js`：侧栏项注册表，`taskList` 项（`hidden: true`）
- `frontend/flight-platform-frontend/src/renderer/src/components/layout/FastViewBar.vue`：侧栏组件，引用 `taskList` key 做激活态判断与图标样式
- `frontend/flight-platform-frontend/src/renderer/src/pages/login/LoginPage.vue:77`：登录成功后默认 `router.replace({ name: 'TaskList' })`
- `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskCreatePage.vue:18`：创建任务后返回 `{ name: 'TaskList' }`
- `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskDetailPage.vue:559,828`：返回列表按钮 `{ name: 'TaskList' }`

## 0b 接手的前置问题

无前置问题（本 fix 为新立项，看板 §4.2 尚未登记此条；立项后需在看板 §4.2 加行 fix-23）。

## 1. 任务目标

- 做什么：软件启动/登录后，默认首页从旧的任务管理列表视图（`TaskList` / `TaskListPage.vue`）切换为新的任务管理多视图（`TaskFileManagement` / `TaskFileManagementPage.vue`，树形工作区 + 列表双视图）；随后清理代码中旧任务管理视图及其独占组件，避免死代码与双入口混淆。
- 什么算成：登录后落地页渲染 `TaskFileManagementPage.vue`；路由不再存在 `TaskList` name；全仓零引用指向旧视图；旧视图文件及独占组件已删除；`npm run lint` / `npm run build` 均 EXIT=0。
- 本任务不碰什么：不改新视图 `TaskFileManagementPage.vue` 内部逻辑；不删 `TaskResultTree`/`TaskResultProperties`/`taskResultModel`/`TaskResultContextMenu`（被 `TaskDetailPage`/`TaskFileDetailPage` 共用）；不动后端、不动达梦/ClickHouse、不动路由中除默认首页外的其他记录。

## 1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 路由默认首页切换 | 根路径 `/` 默认子路由指向新视图 | `routes.js` 改动 | 默认子路由 `path: ''` 的 `name` 为 `TaskFileManagement`，`TaskList` 路由记录不再出现 | §4.1 |
| F2 | 登录/创建/返回导航统一指向新视图 | 所有指向 `TaskList` 的程序化导航改为 `TaskFileManagement` | `LoginPage.vue`、`TaskCreatePage.vue`、`TaskDetailPage.vue` 改动 | 3 处 `router.push/replace({ name: 'TaskList' })` 均改为 `TaskFileManagement`，无遗留 | §4.2 |
| F3 | 侧边栏移除旧 taskList 入口 | 侧栏注册表与组件不再引用 `taskList` | `fastViewBarItems.js`、`FastViewBar.vue` 改动 | `taskList` 项及 `TaskIcon` import 已移除；`FastViewBar.vue` 无 `taskList` 相关判断 | §4.3 |
| F4 | 删除旧任务管理视图及独占组件 | 删除旧视图主文件与仅旧页使用的 `TaskPropertiesPanel.vue` | `TaskListPage.vue`、`TaskPropertiesPanel.vue` 被删除 | 2 文件不存在；全仓 `grep TaskList\|TaskPropertiesPanel` 零命中（路由/导航除外已改） | §4.4 |
| F5 | 验证 | 编译、lint、构建及路由跳转实测 | `npm run lint` / `npm run build` 输出；浏览器眼验 | `lint` 0 问题、`build` EXIT=0；登录后默认落地新视图；点「返回列表」进入新视图 | §6 |

## 2. 规格来源与出入

| 来源 | 原文 | 本任务采用 |
|---|---|---|
| 用户需求 | 「启动时默认显示旧的任务管理视图，查一下怎么回事；改为新的，然后可以将代码中旧的任务管理视图清除了」 | 启动首页改为 `TaskFileManagement`；旧视图代码清理 |
| routes.js | 默认子路由 `path: ''` → `TaskListPage.vue` | 改为 `TaskFileManagementPage.vue` |
| fastViewBarItems.js | `taskList` 项 `hidden: true` 仍注册 | 移除该注册项 + `TaskIcon` import |
| fastViewBar.vue | `items` 数组含 `'taskList'`；激活态判断含 `taskList`；`business-entry-icon` 含 `'taskList'` | 全部移除 `taskList` 相关分支 |

## 3. 决策点（已确认）

| ID | 决策 | 备选 | 被否决理由 |
|---|---|---|---|
| D1 | 启动默认首页改为 `TaskFileManagement`（新任务管理多视图） | 保留 `TaskList` 作为默认首页 | 用户明确要求改为新视图 |
| D2 | 旧视图 `TaskListPage.vue` 连同独占组件 `TaskPropertiesPanel.vue` 一并删除 | 仅改路由，保留旧页文件 | 用户要求「代码中旧的任务管理视图清除了」，避免死代码 |
| D3 | `TaskResultTree`/`TaskResultProperties`/`taskResultModel`/`TaskResultContextMenu` 保留 | 一并删除 | 这些组件被 `TaskDetailPage` 与 `TaskFileDetailPage` 共用，非旧列表视图独占 |

## 4. 实施范围

### 新建
（无）

### 修改
1. `frontend/flight-platform-frontend/src/renderer/src/router/routes.js`：默认子路由 `path: ''` 的 `name` 由 `TaskList` 改为 `TaskFileManagement`，`component` 指向 `TaskFileManagementPage.vue`
2. `frontend/flight-platform-frontend/src/renderer/src/pages/login/LoginPage.vue`：登录成功默认跳转 `{ name: 'TaskList' }` 改为 `{ name: 'TaskFileManagement' }`
3. `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskCreatePage.vue`：创建后返回 `{ name: 'TaskList' }` 改为 `{ name: 'TaskFileManagement' }`
4. `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskDetailPage.vue`：2 处返回列表按钮 `{ name: 'TaskList' }` 改为 `{ name: 'TaskFileManagement' }`
5. `frontend/flight-platform-frontend/src/renderer/src/components/layout/FastViewBar.vue`：`items` 数组移除 `'taskList'`；激活态判断移除 `taskList` 分支；`business-entry-icon` 数组移除 `'taskList'`
6. `frontend/flight-platform-frontend/src/renderer/src/data/layout/fastViewBarItems.js`：移除 `taskList` 注册项；移除 `TaskIcon` import（若无其他使用）

### 测试改动
（无，前端无单测，验收以 lint/build + 人工眼验为准）

### 删除
1. `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskListPage.vue`
2. `frontend/flight-platform-frontend/src/renderer/src/pages/task/components/TaskPropertiesPanel.vue`

### 禁区外存量改动
（无）

## 5. 关键行为契约

- 登录成功后无 `redirect` 查询参数时，落地 `/{name: 'TaskFileManagement'}`，渲染新任务管理多视图（默认树形工作区，localStorage 记住的 viewMode 生效）。
- 任务详情页「返回列表」与任务创建页返回，均进入 `TaskFileManagement` 而非旧列表。
- 侧边栏不再出现 `taskList` 条目（本身 `hidden: true`，但注册表与组件逻辑需清理干净）。
- 路由 name `TaskList` 在全仓不再出现（routes.js 已改，导航已改）。

## 6. 验证方案

| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 静态检查 | `cd frontend/flight-platform-frontend && npm run lint` | `0 problems` / EXIT=0 |
| 构建 | `cd frontend/flight-platform-frontend && npm run build` | EXIT=0，无未解析的 `TaskList` 引用 |
| 零引用核验 | `grep -rn "name: 'TaskList'\|TaskListPage\|TaskPropertiesPanel" src/ --include="*.js" --include="*.vue"` | 无命中（`TaskFileManagement` 除外） |
| 路由实测（人工眼验） | 启动 Electron，登录后观察默认落地页；点任务详情「返回列表」 | 默认落地 `TaskFileManagementPage.vue`（树形工作区/列表）；返回列表进入新视图 |
| 非 admin 权限复测 | 用非 admin 账号登录，确认 `task:view` 权限下可正常进入新视图 | 不 403，正常渲染 |

> 涉及 UI 行为改动，单测/lint/build 全绿不等于对，**必须人工眼验**默认落地页与返回列表行为。

## 7. 风险

| 风险 | 处置 |
|---|---|
| 某处指向 `TaskList` 的导航遗漏，导致点击后路由 404/空白 | 实施前全仓 grep 所有 `TaskList` 出现点，逐一核对；实施后再次 grep 零命中 |
| `TaskIcon` import 移除后其他地方仍引用 | 实施前 grep `TaskIcon` 确认仅 `fastViewBarItems.js` 一处 |
| 非 admin 账号缺 `task:view` 权限导致新视图 403 | 新视图已有 `permission: 'task:view'`，与旧视图一致；登录后 token 里若有该权限即可进入，验收时用非 admin 账号复测 |

## 8. 待澄清项

（无）

## 9. 实施后差异

- 路由默认首页：`routes.js` 根路径 `/` 默认子路由 `name` 由 `TaskList` 改为 `TaskFileManagement`，component 指向 `TaskFileManagementPage.vue`；无 `TaskList` 路由记录残留。
- 程序化导航：`LoginPage.vue:77`、`TaskCreatePage.vue:18`、`TaskDetailPage.vue:559/828` 均由 `{ name: 'TaskList' }` 改为 `{ name: 'TaskFileManagement' }`；全仓 `grep name: 'TaskList'` 零命中。
- 侧边栏：`fastViewBarItems.js` 移除 `taskList` 注册项与 `TaskIcon` import；`FastViewBar.vue` 移除 `items` 数组、激活态判断、`business-entry-icon` 数组中 `'taskList'` 分支；全仓 `grep \btaskList\b` / `TaskIcon` 零命中。
- 删除旧视图：`TaskListPage.vue`、`TaskPropertiesPanel.vue` 已删除；全仓 `grep TaskListPage\|TaskPropertiesPanel` 零命中；`TaskResultTree`/`TaskResultProperties`/`taskResultModel`/`TaskResultContextMenu` 未误删（TaskDetail/TaskFileDetail 共用，保留）。
- 验证：`npm run build` EXIT=0，产物含 `TaskFileManagementPage`、不含 `TaskListPage`；`npm run lint` 有 5 个 `no-unused-vars` error，均位于非本 fix 范围的 `data/icd/treeContextMenu.js`、`pages/template/components/TemplateConditionProperties.vue`、`pages/template/components/TemplateLogicWorkspace.vue`（他人半成品，按 §13.5 不修，已在 tasks.md 备注）；本 fix 改动文件未引入任何 error。
- 人工眼验：本会话未完成（无图形环境/无系统 Chrome，无法启动 Electron）。需用户启动 Electron、登录后确认默认落地页为新任务管理多视图（树形工作区/列表），且任务详情页「返回列表」进入新视图；非 admin 账号复测无 403。
- 提交：docs f310b94；前端 9c5bd78。
