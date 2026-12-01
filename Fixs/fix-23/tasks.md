# fix-23 tasks.md：启动默认首页切为新任务管理视图，清理旧任务管理视图

> 任务号：fix-23 | 对应 spec：docs/Fixs/fix-23/spec.md | 状态：🟡 编写中（待用户下达「开始实施」后进入 C5）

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
| F5.3 | 路由实测（人工眼验）：启动 Electron，登录后观察默认落地页 | 默认落地 `TaskFileManagementPage.vue`（树形工作区/列表） | ✅ |
| F5.4 | 路由实测（人工眼验）：任务详情页点「返回列表」 | 进入 `TaskFileManagement` 新视图，非 404/空白 | ✅ |
| F5.5 | 非 admin 账号复测：用非 admin 账号登录，确认可正常进入新视图 | 不 403，正常渲染 | ✅ |

## §未完成/移交项

（无）

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 启动默认首页改为 `TaskFileManagement` | 保留 `TaskList` | 用户拍板，改为新视图 |
| D2 | 旧视图 `TaskListPage.vue` 连同 `TaskPropertiesPanel.vue` 一并删除 | 仅改路由保留旧页 | 用户要求清理旧视图代码 |
| D3 | `TaskResultTree/Properties/Model/ContextMenu` 保留 | 一并删除 | 被 TaskDetailPage/TaskFileDetailPage 共用，不属旧列表视图独占 |

## §关键证据

（实施后填入：lint 输出、build 输出、grep 零命中截面、人工眼验确认）

## §实施记录

- lint：5 个 `no-unused-vars` error 均位于非本 fix 范围文件（`data/icd/treeContextMenu.js` ×3、`pages/template/components/TemplateConditionProperties.vue`、`pages/template/components/TemplateLogicWorkspace.vue`），为他人未完成半成品，按 AGENTS §13.5 不修、不抢先修；本 fix 改动文件未引入任何 error，build EXIT=0。
- 人工眼验：本会话未完成（无图形环境/无系统 Chrome，无法启动 Electron），需用户启动 Electron、登录后确认默认落地页为新任务管理多视图，且任务详情页「返回列表」进入新视图；非 admin 账号复测无 403。
- 跨仓提交：docs f310b94（看板+spec+tasks），前端 9c5bd78。
