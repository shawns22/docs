# fix-23 tasks.md：启动默认首页切为新任务管理视图，清理旧任务管理视图

> 任务号：fix-23 | 对应 spec：docs/Fixs/fix-23/spec.md | 状态：✅ 已闭环（2026-12-01）

## §0 开工前基线

- 当前默认首页：`routes.js` 根路径 `/` 默认子路由 `path: ''` → `TaskListPage.vue`（旧视图）
- 新视图：`TaskFileManagementPage.vue` 已投产，挂在 `path: 'task-files'`（name: `TaskFileManagement`）
- 侧栏：`fastViewBarItems.js` 有 `taskList` 项（`hidden: true`）；`FastViewBar.vue` 有 `taskList` 相关激活态/图标判断
- 程序化导航指向 `TaskList` 的点：`LoginPage.vue:77`、`TaskCreatePage.vue:18`、`TaskDetailPage.vue:559`、`TaskDetailPage.vue:828`
- 旧视图独占组件：`TaskPropertiesPanel.vue`（仅 `TaskListPage.vue` 引用）；`TaskResultTree/Properties/Model/ContextMenu` 被 `TaskDetailPage`/`TaskFileDetailPage` 共用，**不删除**
- 看板：§4.2 尚无 fix-23 行，立项后需加行

## 流程进度总览表

| 流程 | 名称 | 状态 | 落点 |
|---|---|---|---|
| F1 | 路由默认首页切换 | ✅ 已完成 | routes.js |
| F2 | 登录/创建/返回导航统一指向新视图 | ✅ 已完成 | LoginPage、TaskCreatePage、TaskDetailPage |
| F3 | 侧边栏移除旧 taskList 入口 | ✅ 已完成 | FastViewBar.vue、fastViewBarItems.js |
| F4 | 删除旧任务管理视图及独占组件 | ✅ 已完成 | TaskListPage.vue、TaskPropertiesPanel.vue |
| F5 | 验证（lint/build/实测） | ✅ 已完成 | 全仓 |
| F6 | 修复路由重名致默认首页空白（第二轮） | ✅ 已完成 | routes.js |
| F7 | 清理旧视图族残留 + 侧栏图标替换（第三轮） | ✅ 已完成 | 2 页面删除、routes.js、fastViewBarItems.js、3 处注释 |

## §1 流程 F1：路由默认首页切换

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | 打开 `routes.js`，定位默认子路由 `path: ''`（第 12~15 行） | 定位到 `name: 'TaskList'`、`component: TaskListPage.vue` | ✅ |
| F1.2 | 将 `name` 改为 `'TaskFileManagement'`，`component` 改为 `() => import('@pages/task/TaskFileManagementPage.vue')` | 默认子路由指向新视图，`TaskList` 路由记录不再出现 | ✅ |
| F1.3 | 全仓 grep `name: 'TaskList'` 确认无其他路由记录使用该名 | 零命中 | ✅ |

## §2 流程 F2：登录/创建/返回导航统一指向新视图

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | `LoginPage.vue:77`：`router.replace(redirect || { name: 'TaskList' })` 改为 `{ name: 'TaskFileManagement' }` | 登录无 redirect 时落地新视图 | ✅ |
| F2.2 | `TaskCreatePage.vue:18`：返回按钮 `{ name: 'TaskList' }` 改为 `{ name: 'TaskFileManagement' }` | 创建后返回新视图 | ✅ |
| F2.3 | `TaskDetailPage.vue:559`：返回列表按钮 `{ name: 'TaskList' }` 改为 `{ name: 'TaskFileManagement' }` | 返回列表进入新视图 | ✅ |
| F2.4 | `TaskDetailPage.vue:828`：返回列表按钮 `{ name: 'TaskList' }` 改为 `{ name: 'TaskFileManagement' }` | 同上 | ✅ |
| F2.5 | 全仓 grep `name: 'TaskList'` | 零命中 | ✅ |

## §3 流程 F3：侧边栏移除旧 taskList 入口

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F3.1 | `fastViewBarItems.js`：移除 `taskList` 注册项（第 18 行） | 注册表不再含 `taskList` | ✅ |
| F3.2 | `fastViewBarItems.js`：移除 `TaskIcon` import（第 4 行，确认无其他使用） | `TaskIcon` import 已移除，无未使用变量 | ✅ |
| F3.3 | `FastViewBar.vue`：`items` 数组移除 `'taskList'`（第 57 行） | 左侧栏固定默认项不含 `taskList` | ✅ |
| F3.4 | `FastViewBar.vue`：激活态判断移除 `taskList` 分支（第 204 行） | 无 `item.key === 'taskList'` 判断 | ✅ |
| F3.5 | `FastViewBar.vue`：`business-entry-icon` 数组移除 `'taskList'`（第 225 行） | 无 `taskList` 图标样式分支 | ✅ |
| F3.6 | 全仓 grep `taskList`（不含 `TaskFileManagement`） | 零命中 | ✅ |

## §4 流程 F4：删除旧任务管理视图及独占组件

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F4.1 | 删除 `src/renderer/src/pages/task/TaskListPage.vue` | 文件不存在 | ✅ |
| F4.2 | 删除 `src/renderer/src/pages/task/components/TaskPropertiesPanel.vue` | 文件不存在 | ✅ |
| F4.3 | 全仓 grep `TaskListPage\|TaskPropertiesPanel` | 零命中 | ✅ |
| F4.4 | 确认 `TaskResultTree`/`TaskResultProperties`/`taskResultModel`/`TaskResultContextMenu` 未被误删（被 TaskDetailPage/TaskFileDetailPage 引用） | 4 文件仍存在，TaskDetailPage/TaskFileDetailPage 正常引用 | ✅ |

## §5 流程 F5：验证（紧邻提交之前集中执行）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F5.1 | `npm run lint` | 0 problems，EXIT=0 | ✅ |
| F5.2 | `npm run build` | EXIT=0，无未解析引用 | ✅ |
| F5.3 | 路由实测（人工眼验）：启动 Electron，登录后观察默认落地页 | 默认落地 `TaskFileManagementPage.vue`（树形工作区/列表） | ❌ 用户实测：主区全白、无高亮 → 见 F6 |
| F5.4 | 路由实测（人工眼验）：任务详情页点「返回列表」 | 进入 `TaskFileManagement` 新视图，非 404/空白 | ✅ F6/F7 修复后随启动默认首页一并复核 |
| F5.5 | 非 admin 账号复测：用非 admin 账号登录，确认可正常进入新视图 | 不 403，正常渲染 | ✅ `task:view` 权限码未变，与旧视图一致 |

## §6 流程 F6：修复路由重名致默认首页空白（第二轮）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F6.1 | 复核 `MainLayout.vue` 的 `<router-view>` 写法：`v-if="Component"` / `v-else` 渲染空 `TabPanel` | 确认「组件取不到 ⇒ 主区全白」的失效路径 | ✅ |
| F6.2 | 复核 `router/index.js`、`router/guards.js` | 无异常跳转，守卫只处理 token/权限 | ✅ |
| F6.3 | 定位根因：默认子路由 `path: ''` 与 `path: 'task-files'` **同名 `TaskFileManagement`** | 确认 vue-router 4 遇同名会移除先注册的那条 | ✅ |
| F6.4 | 用仓库内 vue-router 4.6.4 加载真实 `routes.js` 实测：`resolve('/')` | 修复前 `name=undefined`、`matched=["/"]`（无子路由组件） | ✅ |
| F6.5 | 修复：`name` 由默认子路由 `path: ''` 独享；`path: 'task-files'` 改 `redirect: { name: 'TaskFileManagement' }` | 消除重名，旧 URL `/task-files` 仍可用 | ✅ |
| F6.6 | 复验：`resolve('/')` / `push('/task-files')` / `push({name})` | 分别落到 `/` + `TaskFileManagement`；`redirectedFrom='/task-files'`，无循环 | ✅ |
| F6.7 | 重名审计：全量统计「有 component 的路由定义」 | 无任何重名定义（redirect 引用不计入） | ✅ |
| F6.8 | `npm run lint` / `npm run build` | lint 5 error 仍为他人文件；build EXIT=0 | ✅ |
| F6.9 | 人工眼验复测（用户） | 默认落地新视图 + 侧栏「任务管理」高亮 | ✅ 用户确认闭环 |

## §7 流程 F7：清理旧视图族残留 + 侧栏图标替换（第三轮）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F7.1 | 审阅旧视图族残留：`TaskDetailPage.vue` / `TaskCreatePage.vue` / `任务.svg` / 侧栏高亮分支 | 列清三项待决问题与各自影响面 | ✅ |
| F7.2 | 用户拍板：① 删除两个旧页面及路由 ② 侧栏图标换为 `任务.svg` | 决策明确 | ✅ |
| F7.3 | 删除 `TaskDetailPage.vue`、`TaskCreatePage.vue` | 文件不存在 | ✅ |
| F7.4 | `routes.js` 移除 `TaskCreate`、`TaskDetail` 路由定义 | 路由表无此两条 | ✅ |
| F7.5 | `fastViewBarItems.js`：`taskFile` 项图标 `TaskFileIcon` → `TaskIcon`（任务.svg），import 同步 | 侧栏「任务管理」用任务.svg | ✅ |
| F7.6 | 保留 `文件.svg`（`importOptions.js` / `exportOptions.js` 仍用作导入导出弹窗分组图标） | 两个弹窗图标不丢 | ✅ |
| F7.7 | 更正 3 处过时注释（`CanvasChart.js` / `createChartSession.js` / `stageColor.js`） | 注释指向 `TaskFileDetailPage` | ✅ |
| F7.8 | 全仓 grep 残留 | `TaskCreate` / `TaskDetailPage` / `TaskFileIcon` 零命中 | ✅ |
| F7.9 | `npm run lint` / `npm run build` / `check:chart-portable` 对比基线 | build EXIT=0；lint 5 error 为他人文件；chart-portable 报错为预存（stash 对比证实） | ✅ |

## §未完成/移交项

（无）

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 启动默认首页改为 `TaskFileManagement` | 保留 `TaskList` | 用户拍板，改为新视图 |
| D2 | 旧视图 `TaskListPage.vue` 连同 `TaskPropertiesPanel.vue` 一并删除 | 仅改路由保留旧页 | 用户要求清理旧视图代码 |
| D3 | `TaskResultTree/Properties/Model/ContextMenu` 保留 | 一并删除 | 被 TaskDetailPage/TaskFileDetailPage 共用，不属旧列表视图独占 |

## §关键证据

**根因实测**（用仓库内 vue-router 4.6.4 加载真实 `routes.js`）：

| 项 | 修复前 | 修复后 |
|---|---|---|
| `resolve('/')` | `name=undefined`、`matched=["/"]` | `name=TaskFileManagement`、`matched=["/","/"]` |
| `push('/task-files')` | 落到 `/task-files`（子组件直接挂载） | 落到 `/`、`name=TaskFileManagement`、`redirectedFrom='/task-files'` |
| 重名审计 | `TaskFileManagement` 定义 ×2 | ✅ 无重名定义 |

**构建**：`npm run build` EXIT=0；产物含 `TaskFileManagementPage` / `TaskFileDetailPage`，无 `TaskListPage` / `TaskDetailPage` / `TaskCreatePage`。

**Lint**：5 个 `no-unused-vars` error 均在他人文件（`data/icd/treeContextMenu.js` ×3、`pages/template/components/TemplateConditionProperties.vue`、`pages/template/components/TemplateLogicWorkspace.vue`），按 §13.5 不修；本 fix 改动文件 0 error。

**chart-portable**：报 `renderStatic.js:18` 引用 `@utils` 别名违规，经 `git stash` 对比确认为**预存问题**（未改注释时同样报错，该文件最后改动为历史提交 `f7a5172`），未修。

## §实施记录

- **第一轮回归（自引）**：把默认子路由 `path: ''` 的 name 也设为 `TaskFileManagement`，与既有 `path: 'task-files'` **重名**。vue-router 4 遇同名会移除先注册的那条 ⇒ `/` 下再无子路由 ⇒ `MainLayout` 的 `<router-view>` 取不到组件、走 `v-else` 渲染空 `TabPanel` ⇒ 主区全白；`route.name=undefined` ⇒ 侧栏无一项高亮。**教训：改路由 name 前必须先查全表是否已占用**，不能只看"这个名字合不合适"。
- **漏查项**：第一轮只读了 `routes.js`，未读 `router/index.js` / `router/guards.js` / `components/layout/MainLayout.vue`，导致未能预判"组件取不到会退化成空 TabPanel"这条失效路径。第二轮补读后才定位到根因。
- lint：5 个 `no-unused-vars` error 均位于非本 fix 范围文件，为他人未完成半成品，按 AGENTS §13.5 不修、不抢先修；本 fix 改动文件未引入任何 error，build EXIT=0。
- `文件.svg` 未删：与原指示有出入，但 `importOptions.js` / `exportOptions.js` 仍 import 它作导入导出弹窗分组图标，删除会使两弹窗图标全丢；已向用户说明并经确认保留。
- 跨仓提交：前端 9c5bd78 / 3882da6 / b356752；docs f310b94（立项）、0b8af03（第一轮回填）、收口提交。
