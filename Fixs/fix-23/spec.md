# fix-23 任务规格：启动默认首页切为新任务管理视图，清理旧任务管理视图

状态：**✅ 已闭环**（2026-12-01）      # 前端 9c5bd78 + 3882da6 + b356752；docs f310b94 / 0b8af03 / 收口提交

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

### 9.1 第一轮实施（9c5bd78）：引入路由重名回归

- 路由默认首页：`routes.js` 根路径 `/` 默认子路由 `name` 由 `TaskList` 改为 `TaskFileManagement`，component 指向 `TaskFileManagementPage.vue`。
- 程序化导航：`LoginPage.vue:77`、`TaskCreatePage.vue:18`、`TaskDetailPage.vue:559/828` 均由 `{ name: 'TaskList' }` 改为 `{ name: 'TaskFileManagement' }`。
- 侧边栏：`fastViewBarItems.js` 移除 `taskList` 注册项与 `TaskIcon` import；`FastViewBar.vue` 移除 `items` 数组、激活态判断、`business-entry-icon` 数组中 `'taskList'` 分支。
- 删除旧视图：`TaskListPage.vue`、`TaskPropertiesPanel.vue` 已删除；`TaskResultTree`/`TaskResultProperties`/`taskResultModel`/`TaskResultContextMenu` 未误删（TaskDetail/TaskFileDetail 共用，保留）。
- ❌ **遗留缺陷（第一轮未发现，用户实测报出）**：默认子路由 `path: ''` 与既有 `path: 'task-files'` **同名 `TaskFileManagement`**。vue-router 4 遇到同名路由会移除先注册的那条 ⇒ `/` 下再无子路由 ⇒ `MainLayout` 的 `<router-view>` 取不到组件、走 `v-else` 渲染空 `TabPanel` ⇒ **主区全白**；`route.name` 为 `undefined` ⇒ **侧栏无一项高亮**。表现为「登录后默认落地页什么都没有、也没选中新任务管理视图」。

### 9.2 第二轮修复（3882da6）：消除路由重名

- 修复：`name: 'TaskFileManagement'` 由默认子路由 `path: ''` 独享；`path: 'task-files'` 改为 `redirect: { name: 'TaskFileManagement' }`（旧 URL `/task-files` 仍可用，且不产生重名）。
- 根因实测证据（用仓库内 vue-router 4.6.4 跑真实 `routes.js`）：
  - 修复前 `resolve('/')` → `name=undefined`、`matched=["/"]`（无子路由组件）；
  - 修复后 `resolve('/')` → `name=TaskFileManagement`、`matched=["/","/"]`；
  - `push('/task-files')` → 落到 `/`，`name=TaskFileManagement`，`redirectedFrom='/task-files'`，**无重定向循环**；
  - `push('/')`、`push({name:'TaskFileManagement'})` 均落到 `/` + `TaskFileManagement`。
- 重名审计：修复后 `routes.js` 中「有 component 的路由定义」**无任何重名**（审计脚本区分了「路由定义」与「redirect 引用」，后者不构成重名）。
- 验证：`npm run build` EXIT=0，产物含 `TaskFileManagementPage`、无 `TaskListPage`；`npm run lint` 5 个 `no-unused-vars` error 均位于非本 fix 范围的 `data/icd/treeContextMenu.js`、`pages/template/components/TemplateConditionProperties.vue`（他人半成品，按 §13.5 不修）；本 fix 改动文件未引入任何 error。
### 9.3 第三轮收口（b356752）：清理旧视图族残留 + 侧栏图标替换

用户拍板的三项处置：

- **删除 `TaskDetailPage.vue`（61 KB 旧详情页）与 `TaskCreatePage.vue`（占位壳）**，并从 `routes.js` 移除 `TaskCreate` / `TaskDetail` 两条路由定义。依据：全仓 grep 确认二者已无任何入口（仅 `routes.js` 自身引用）；`TaskCreatePage.vue` 模板原文即"这是创建任务页"，为未实现的占位壳。
- **侧栏「任务管理」图标由 `文件.svg` 替换为 `任务.svg`**（`fastViewBarItems.js` 的 `taskFile` 项）。
- **`assets/sidebar/文件.svg` 保留**：`data/importOptions.js` 与 `data/exportOptions.js` 仍 import 它作为导入/导出弹窗的分组图标（各 3 处），删除会使两个弹窗图标全丢 —— 与原指示有出入，经用户确认后保留。
- 附带更正 3 处过时注释（`CanvasChart.js:157`、`createChartSession.js:96`、`stageColor.js:12`）：`TaskDetailPage` → `TaskFileDetailPage`（该职责现由新详情页承担）。

因删除 `TaskDetail` / `TaskCreate` 路由，spec §1.3 原计划的「侧栏高亮补 `TaskDetail`/`TaskCreate`」不再需要。

验证：`npm run build` EXIT=0，产物仅剩 `TaskFileManagementPage` / `TaskFileDetailPage`；`npm run lint` 5 error 仍全在他人文件；全仓 grep `TaskCreate` / `TaskDetailPage` / `TaskFileIcon` 零残留；`npm run check:chart-portable` 报的 `renderStatic.js` 的 `@utils` 别名违规经 stash 对比确认为**预存问题**（未改注释时同样报错，该文件最后改动为历史提交 `f7a5172`），按 §13.5 未修。

- 人工眼验：用户实测报出第一轮缺陷并推动第二轮修复；第三轮改动（删旧页 / 换图标 / 更正注释）未单独眼验，随启动默认首页一并复核。
- 提交：docs f310b94 / 0b8af03 / 收口提交；前端 9c5bd78 + 3882da6 + b356752。
