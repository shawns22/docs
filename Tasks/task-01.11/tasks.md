# task-01.11 任务清单：数据详情页返回入口 + 模板详情多标签

> 状态：✅ 已闭环（2026-12-02）｜前端提交 `dce41fd`

## §0 开工前基线

- 看板 §4.1 新增 task-01.11 行，状态：立项（承接：前端）
- 编号说明：`task-01.10` 是本任务的直接前身（「新任务管理视图详情按钮跳转执行情况」），本次是其详情页体验的延续，沿用 01 系列
- 涉及文件（前端仓 `frontend/flight-platform-frontend/`）：
  - `src/renderer/src/pages/task/TaskProjectDetailPage.vue`（详情页包装，F1+F2+F3 主战场）
  - `src/renderer/src/pages/task/TaskFileDetailPage.vue`（详情内容，F4 轮询收敛）
  - `src/renderer/src/stores/layout/panelStore.js`（新增 `taskDetail` 面板池）
  - `src/renderer/src/data/viewRegistry.js`（注册 `TaskFileDetail`）
  - `src/renderer/src/components/layout/TabPanel.vue`（`panelKey` 白名单加一项）
- 上游依据：用户两条反馈 + 四项拍板（保留左树 / 返回按钮在左树标题栏 / 仅激活标签轮询 / 标签仅模板名）
- 工作树中 `DrawingToolbar.vue`、`TaskFileManagementPage.vue` 有他人在途改动，**本任务未触碰**（提交时已排除）
- **未改后端**：工程树契约（`TaskSubmissionTree.Node`）已足够

## §1 流程 F1：返回入口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 复核「详情页没有返回按钮」的根因 | 定位到条件写错而非功能缺失 | ✅ 已完成 —— `TaskFileDetailPage.vue:564` 按钮带 `v-if="!embedded"`，包装页 `TaskProjectDetailPage.vue:123` 恒传 `embedded` ⇒ 永不显示；且无路由直接渲染内容组件 ⇒ 该分支是死代码 |
| F1.2 | 在左树 `<header>` 加「返回列表」按钮（`ArrowLeft` 图标，样式对齐 `TaskFileDetailPage.vue:1390-1395` 的 `.back-button`） | 按钮可见、样式与全站一致 | ✅ 已完成 —— 标题栏改为 flex 布局：按钮 + 分隔线 + 「判读工程」；按钮高 28px，配色沿用 `#475569` / `#d8e0ea` |
| F1.3 | 按钮点击 → `router.push({ name: 'TaskFileManagement' })` | 回到数据列表页 | ✅ 已完成 |
| F1.4 | 确认 `TaskFileDetailPage` 内的 `!embedded` 死分支**保留不动** | 不误伤未来直接路由到内容组件的场景 | ✅ 已完成 —— `:564` / `:840` 两处按 spec §5.1-4 原样保留 |

## §2 流程 F2：标签基础设施

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | `panelStore.js` 的 `panels` 新增 `taskDetail: { tabs: [], activeTabId: null }` | 独立面板池，与 `templateEdit` 隔离 | ✅ 已完成 |
| F2.2 | **不动** `panelKeys` 导出（`['sidebar','main','bottom']`） | 标签不参与布局持久化，与 `templateEdit` 一致 | ✅ 已完成 —— 核实 `panelKeys` 仅用于 `toSnapshot`/`fromSnapshot`（`:126/158/177`）与 `perspectiveStore`，`templateEdit` 同样不在其中 |
| F2.3 | `viewRegistry.js` 注册 `TaskFileDetail: markRaw(TaskFileDetailPage)` | `addTab` 能按 viewName 映射到组件 | ✅ 已完成 |
| F2.4 | `TabPanel.vue` 的 `panelKey` validator 白名单加 `'taskDetail'` | TabPanel 能渲染该面板 | ✅ 已完成 —— **仅此一行**，其余逻辑未动 |
| F2.5 | 确认 `TabPanel` / `panelStore` / `viewRegistry` 的改动**全部是加法**，既有 4 面板行为零变化 | 规则列表 / ICD / 侧栏 / 底部零回归 | ✅ 已完成 —— 用户眼验回归通过 |

## §3 流程 F3：标签接线

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | 右区改为 `<TabPanel panel-key="taskDetail">`，无标签时显示空态（三态互斥，参考 `RuleProjectWorkspace.vue:219-222`） | 有标签显标签栏、无标签显空态 | ✅ 已完成 —— **实现中修正**：TabPanel 必须常驻（`v-if` 会连带卸载标签内容），故改用 `v-show`；`el-empty` 同步改 `v-show`（`v-else` 规则不合法，见 spec §9.2-1） |
| F3.2 | `openTemplateTab(leaf)`：按 `leaf.taskId` 去重 —— 已开则激活，未开则 `addTab('taskDetail', leaf.name, null, 'TaskFileDetail', { taskId, templateRevision, embedded: true, active: true })` | 点左树模板节点 = 开/切标签 | ✅ 已完成 —— 标签标题 = 模板名（悬浮显示全名，由树节点 `name` 决定） |
| F3.3 | 首屏：树加载完成后，若无标签则自动打开「`query.templateId` 匹配 ⇒ 路由 taskId 匹配 ⇒ 第一个带 `taskId` 的叶子」，并同步 URL | 首屏恰好 1 个标签 | ✅ 已完成 —— 触发点在 `load()` 成功回调内（树是开标签的前提，见 spec §9.2-4） |
| F3.4 | `watch(panelStore.panels.taskDetail.activeTabId)`：把激活态写进每个 `tab.data.active`（`v-bind="tab.data"` 自动下传） | 每个标签知道自己是激活的 | ✅ 已完成 —— `addTab` 之后**立即**同步一次，不等异步 watch |
| F3.5 | 激活标签变化 → 同步左树高亮 + `router.replace({ query: { ...route.query, templateId } })` | 树与 URL 跟随 | ✅ 已完成 —— 高亮改为 `activeNode \|\| fallbackNode`（激活标签是权威，见 spec §9.2-3） |
| F3.6 | `watch(() => route.query.templateId)`：命中则打开/激活对应标签 | URL 可双向驱动 | ✅ 已完成 —— **修正**：spec 原定「命中已开标签则激活」，实施为「命中就开或激活」（手改地址栏指向未打开的模板时也要有反应，见 spec §9.2-2） |
| F3.7 | `watch(() => props.taskId)`：**先清空 `taskDetail` 标签池**再加载新树 | 切换数据文件不串标签 | ✅ 已完成 —— 清空顺序：`tabs.splice` → `activeTabId = null` → `treeReady = false` → `load()` |
| F3.8 | 关闭标签后 `activeTabId` 为 `null` 的分支处理（显示空态而非白屏） | 全关完不崩 | ✅ 已完成 —— `showTabPanel` 为 false 时走 `el-empty`；空态文案合并为 `emptyDescription`（error → 「本次未运行」→「请选择模板」） |

## §4 流程 F4：轮询收敛

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | `TaskFileDetailPage` 新增 `active` prop（Boolean，默认 `true`） | 向后兼容，不传时行为不变 | ✅ 已完成 |
| F4.2 | `canQueryTask()` 纳入 `props.active` | 非激活标签不再续期轮询 | ✅ 已完成 —— `canQueryTask = () => pageActive && !document.hidden && props.active` |
| F4.3 | `watch(() => props.active)`：false → `pauseQueries()`；true → `loadPage({ entry: entryState.value !== 'ready' })`（不清页面，只刷数据） | 切走停、切回刷 | ✅ 已完成 —— 非 entry 模式保留阶段筛选 / 检查器展开态；失活时 `pauseQueries()` 的 `requestSerial += 1` 顺带作废在途请求 |
| F4.4 | 确认新开标签后 `active` 标志**立即**同步（不只靠异步 watch） | 新标签立刻是激活态、其余立刻停轮询 | ✅ 已完成 —— `openTemplateTab` 内 `addTab` 后立即调 `syncActiveFlags()` |
| F4.5 | 确认工程树自身的 2.5 秒轮询（`TaskProjectDetailPage.vue:74`）保持不变 | 页面级单条轮询，不放大 | ✅ 已完成 —— 未改动 |

## §5 流程 F5：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | `npm run lint` | EXIT=0，无**新增** error | ✅ 已完成 —— 7 errors 全为存量（`treeContextMenu.js` 3 / `TemplateConditionProperties.vue` 1 / `RuleProjectTree.vue` 3），本次改动的 5 个文件 0 error |
| F5.2 | `npm run build` | EXIT=0 | ✅ 已完成 —— EXIT=0（18.63s） |
| F5.3 | 人工眼验：spec §6 实测 1~11 | 全部符合 | ✅ 已完成（用户验证通过） |
| F5.4 | 回归：规则列表标签 / ICD 侧栏底部标签 / 详情页内部功能 | 零回归 | ✅ 已完成（用户验证通过） |
| F5.5 | 前端提交 + 文档回填 + 看板状态，同一次提交（docs） | 铁律：看板与文档同批 | ✅ 已完成 —— 前端 `dce41fd`（5 文件）；docs 见实施记录 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 数据列表页筛选/分页在「详情 → 返回」后不保留 | 组件重新挂载，仅恢复 `viewMode` 与左树宽度；不在本任务范围（改动会碰 `TaskFileManagementPage.vue` = fix-24 范围） | 待用户决定是否另立 fix | 待定 |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 页面结构 | A 保留左树 + 右区标签；B 去掉左树纯标签页 | 用户选 A —— 左树兼作「打开标签」的入口（B 下无开标签途径） |
| D2 | 返回按钮位置 | A 左树标题栏；B 右侧内容头部；C 左上角浮动 | 用户选 A —— 全页唯一一处，不随标签重复（B 会每标签一个） |
| D3 | 轮询策略 | A 仅激活标签轮询；B 全部轮询 | 用户选 A —— 常驻标签 + 全轮询 ⇒ 请求量随标签数线性放大 |
| D4 | 标签标题 | A 模板名 + 状态点；B 仅模板名；C 模板名 + 任务号 | 用户选 B —— 与规则列表模板标签一致 |
| D5 | 标签池归属 | A 复用 `templateEdit`；B 新增 `taskDetail` | B（实现侧判定）—— `templateEdit` 池与规则列表互相污染（`RuleProjectWorkspace.vue:660-662` 已有按 templateId 清理逻辑） |
| D6 | 激活态下传方式 | A `tab.data.active` + `v-bind`；B `provide/inject`；C 改 TabPanel 为 keep-alive | A —— B/C 都要动通用 `TabPanel`（4 个既有使用方），A 零侵入 |

## §关键证据

- `TaskFileManagementPage.vue:846-852`：列表 → 详情跳转（`name: 'TaskFileDetail'`, `params: { taskId }`）
- `routes.js:36-41`：`TaskFileDetail` 路由指向 `TaskProjectDetailPage.vue`（**不是**内容组件）
- `TaskFileDetailPage.vue:564` / `:840`：返回按钮被 `v-if="!embedded"` 挡住
- `TaskProjectDetailPage.vue:118-124`（改前）：包装页恒传 `embedded`，右区单实例 + `:key` 重建
- `TaskProjectDetailPage.vue:27-31`（改前）：`selected` 三级回退（`query.templateId` → `taskId` → 首个带 taskId 的叶子）→ 实施拆成 `fallbackNode` + `activeNode`
- `TaskProjectDetailPage.vue:50-53`（改前）：树节点点击 → `router.replace({ query: { templateId } })` → 实施改为 `openTemplateTab`，URL 统一由 `watch(activeTabId)` 写
- `TaskProjectDetailPage.vue:74`：工程树 2.5 秒轮询（页面级单条，未改）
- `TaskFileDetailPage.vue:51`（改前）：`canQueryTask = () => pageActive && !document.hidden` → 实施追加 `&& props.active`
- `TaskFileDetailPage.vue:435-459` / `:477-522`：1 秒轮询自续期链 + `finally` 里续期
- `TaskFileDetailPage.vue:546-557`：`onActivated/onDeactivated` 仅对 keep-alive 生效，标签 `v-show` 场景不触发 —— 这正是必须引入 `active` prop 的原因
- `RuleProjectWorkspace.vue:719-724` / `:219-222`：规则列表的 `TabPanel` 接入与三态互斥范式
- `panelStore.js:27`：`panels` 里 `templateEdit` 的定义方式（新增 `taskDetail` 照此）
- `panelStore.js:6` / `:126/158/177`：`panelKeys` 仅用于布局持久化，`templateEdit` 也不在其中
- `viewRegistry.js:17-26`：标签组件注册表（新增 `TaskFileDetail` 照此）
- `TabPanel.vue:17`：`panelKey` validator 白名单
- `TabPanel.vue:289`：标签内容用 `v-show` 常驻（**非** keep-alive）⇒ 失活钩子不触发
- `TabPanel.vue:274-281` / `:304-314`：标签关闭钮、拖拽排序、右键批量关闭（复用，零改造）
- 后端 `TaskDetailTreeService.java:78-79`、`TaskSubmissionTree.java:114`：工程树契约（`Node` 含 `taskId/templateId/templateRevision/name/rules`）

## §实施记录

- 2026-12-02：立项。用户反馈两条（详情页无返回按钮 / 详情页需按规则列表做成模板多标签），核实代码定位根因，用户拍板 D1~D4，spec/tasks 落地，docs 提交 `b1dfd41`
- 2026-12-02：实现侧补充决策 D5（标签池独立为 `taskDetail`，不与规则列表的 `templateEdit` 混用）
- 2026-12-02：实施 F1~F4（5 个文件）。实施中修正 4 处（`v-show` 互斥、URL 反向同步语义、树高亮来源拆分、首屏开标签触发点），记于 spec §9.2；实现侧追加 D6（激活态下传方式）
- 2026-12-02：前端提交 `dce41fd`（仅 5 个改动文件；`DrawingToolbar.vue` 的他人在途改动已排除）
- 2026-12-02：验证 —— lint 7 errors 全为存量（本次改动 5 文件 0 error）/ build EXIT=0（18.63s）/ 用户人工眼验通过
- 2026-12-02：闭环，docs 回填 + 看板归档（§4.1 → §2）
