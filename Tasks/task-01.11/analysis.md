# task-01.11 调研分析：数据详情页返回入口 + 模板多标签

> 调研基线：前端 `de5d5bf`（fix-25 闭环后）；后端未涉及。
> 全部结论来自实际读码，非推测。关键出处见文末「§7 关键证据」。

---

## 1. 需求落点与现状

### 1.1 数据列表 → 详情页的跳转链

```
TaskFileManagementPage.vue:846  openTaskDetail(row)
  └─ router.push({ name: 'TaskFileDetail', params: { taskId: row.taskId } })
       └─ routes.js:36-41   path 'task-files/:taskId'  name 'TaskFileDetail'
            └─ component: TaskProjectDetailPage.vue      ← 真正的详情页（包装页）
                 └─ :118-124  <TaskFileDetailPage embedded ... />   ← 真正的详情内容
```

**两处「详情」入口都指向同一个页面**：表格「规则详情」列的「详情」按钮（`:288-300`）与行右键「查看详情」（`:351-353` → `runCtxOp('detail')`）。

### 1.2 现象 1「没有返回按钮」的根因

`TaskFileDetailPage.vue` **确实有**返回按钮：

```vue
<!-- TaskFileDetailPage.vue:564 -->
<el-button v-if="!embedded" class="back-button" @click="router.push({ name: 'TaskFileManagement' })">
  <el-icon><ArrowLeft /></el-icon>返回列表
</el-button>
```

但 `embedded` 由包装页恒为 `true`（`TaskProjectDetailPage.vue:123`），且**没有任何路由直接渲染 `TaskFileDetailPage`**（`routes.js` 全文无引用）⇒ 该分支是死代码 ⇒ 页面上永远看不到返回按钮。

> 结论：这是「条件写错/挂错层」而非「功能缺失」。修复有两种取向：① 把按钮放到包装页（本次采用，见 D2）；② 让 `embedded` 变成真值（把返回按钮还给内容组件）。

### 1.3 现象 2「只有单模板详情」的现状

`TaskProjectDetailPage.vue` 结构：

```
Splitpanes
├── Pane 23%  aside.project-tree     「判读工程」el-tree
│                 └── 节点 key/type/name/taskId/templateId/templateRevision/status/rules/children
└── Pane 77%  main.project-content    <TaskFileDetailPage embedded>  ← 单实例
```

- 树的三层：`PROJECT` → `FOLDER` → `TEMPLATE`（叶子，携带 `taskId` / `templateId` / `templateRevision` / `rules`）
- 切模板：树节点点击 → `select(node)` → `router.replace({ query: { ...route.query, templateId } })`
- `selected` computed（`:27-31`）三级回退：`query.templateId` 匹配 → `taskId` 匹配 → 第一个有 `taskId` 的叶子
- 右区用 `v-if="selected?.taskId"` + `:key="selected.taskId"` 整体替换 —— 天然只能有一个模板

### 1.4 后端契约（已核实，本任务不改后端）

`GET /judgement-tasks/{id}/project-tree` → `TaskDetailTreeService.Detail`

```java
public record Detail(String taskId, String submissionId, List<SubmittedTaskRow> tasks,
                     List<TaskSubmissionTree.Node> tree) {}

public record Node(String key, String type, String name, String taskId, String templateId,
                   String templateRevision, String status, TaskRuleSummaryRow rules,
                   List<Node> children) {}
```

- 一个数据文件（taskId）对应一棵「判读工程快照树」，`TEMPLATE` 叶子 = 本次判读跑过的一个模板（携带该模板对应的判读任务 taskId）
- ⇒ **多标签 = 每个 TEMPLATE 叶子一个标签**，数据充足，无需改后端

---

## 2. 参考实现比对：规则列表页（task-02.1 产物）

| 维度 | 规则列表 `RuleProjectWorkspace.vue` | 数据详情页 `TaskProjectDetailPage.vue` |
|---|---|---|
| 左侧 | 规则工程树 | 判读工程树（结构类似） |
| 右侧 | `<TabPanel panel-key="templateEdit">`（`:719-724`） | `<TaskFileDetailPage embedded>` 单实例 |
| 标签池 | `panelStore.panels.templateEdit`（`stores/layout/panelStore.js:27`） | 无 |
| 组件注册 | `viewRegistry.CurrentTemplateEditor`（`data/viewRegistry.js:25`） | 无 |
| 开标签 | `panelStore.addTab('templateEdit', name, null, 'CurrentTemplateEditor', {...})`（`:343`） | — |
| 标签常驻 | `TabPanel` 内部 `v-show`（`TabPanel.vue:289`）⇒ 切换不卸载、不丢状态 | 每次切换整体重建 |
| 三态互斥 | `showTabPanel` + `v-if="!showTabPanel"` 切详情/空态（`:219-222`） | 只有详情/空态两态 |

**通用标签容器 `TabPanel.vue` 已具备的能力**（可直接复用，零改造）：

- `el-tabs type="card"` 标签栏，隐藏激活下划线、卡片态蓝底
- 标签**拖拽排序**（`:74-102`）
- 标签**右键菜单**：关闭 / 关闭其他 / 关闭全部（`:304-314`）
- 每标签 `PropertiesCloseButton` 关闭钮（`:275-279`）
- `beforeTabClose` 关闭守卫（`:21-24`，本次不需要 —— 详情页无草稿）
- 标签宽度 `min-width: 80px / max-width: 160px`（`:450-451`），与 task-02.1 一致

**接入需要的最小改动**（三处，都是既有扩展点）：

| # | 位置 | 改动 | 依据 |
|---|---|---|---|
| 1 | `stores/layout/panelStore.js:27` 附近 | `panels` 里新增 `taskDetail: { tabs: [], activeTabId: null }` | `templateEdit` 就是这么加的 |
| 2 | `components/layout/TabPanel.vue:17` | `panelKey` validator 数组补 `'taskDetail'` | validator 是白名单，不加会报错 |
| 3 | `data/viewRegistry.js` | 注册 `TaskFileDetail: markRaw(TaskFileDetailPage)` | `addTab` 靠 `viewName` 映射组件 |

> `panelStore.js:6` 的 `panelKeys = ['sidebar','main','bottom']` **不用加** `taskDetail` —— 它只用于布局持久化（`:126/158/177`）与 `perspectiveStore`，`templateEdit` 也不在其中（标签不持久化，刷新即丢，与 task-02.1 的 D5/T5 一致）。

---

## 3. 核心技术障碍：标签常驻 ⇒ 轮询放大

### 3.1 详情页的轮询机制

`TaskFileDetailPage.vue`：

- `POLL_INTERVAL_MS`（1 秒）自续期链：`schedulePolling()`（`:435-459`）→ `setTimeout` → `loadPage()` → `finally` 里再 `schedulePolling()`
- 续期前置条件：`if (pollingHalted || !canQueryTask()) return`；`canQueryTask = () => pageActive && !document.hidden`（`:51`）
- 仅在任务处于活跃态（`isActive`）或等待报告生成时轮询（`:441`）
- `onActivated` / `onDeactivated`（`:546-557`）只服务于 **keep-alive** 激活/失活

### 3.2 冲突点

`TabPanel` 用 **`v-show`** 切换标签内容（`TabPanel.vue:289`），**不是** `keep-alive` ⇒ `onActivated` / `onDeactivated` **不会触发** ⇒ 现有「失活即停轮询」的机制在标签页场景下完全失效。

**后果**：开 N 个模板标签 = N 份 1 秒轮询并发（N 个标签各自 `getTaskDetailAPI` + `getTaskAnalysisResultAPI`）。规则列表的模板编辑器无轮询，所以 task-02.1 没暴露这个问题。

### 3.3 解法对比

| 解法 | 做法 | 评价 |
|---|---|---|
| **A. 外部 `active` 标志（本次采用）** | `TaskFileDetailPage` 新增 `active` prop；`canQueryTask()` 追加 `props.active !== false`；`watch(props.active)`：变 false → `pauseQueries()`，变 true → `loadPage()`（非 entry 模式，保留页面内容只刷数据） | 改动局限在详情页自身 + 包装页，**不动通用 `TabPanel`**；语义清晰 |
| B. `provide/inject` 广播激活态 | `TabPanel` provide 当前激活 tabId，子组件 inject 后自己比较 | 需改通用组件并给每个 tab 单独的 provider（per-tab inject），侵入 4 个既有使用方，风险高 |
| C. 全部标签都轮询 | 不加 `active` | 实现最简，但请求量随标签数线性放大，违背用户 D3 |
| D. 改 `TabPanel` 用 `keep-alive` 替换 `v-show` | `v-show` → `<keep-alive>` + `v-if` | 改变通用组件的挂载语义，影响规则列表草稿保留，风险高，否决 |

**`active` 标志如何送达每个标签？** `TabPanel` 渲染内容的方式是 `<component :is="tab.component" v-bind="tab.data" />`（`TabPanel.vue:294-299`）。`tab.data` 是响应式对象 ⇒ **包装页 watch `panelStore.panels.taskDetail.activeTabId`，遍历写 `tab.data.active = (tab.id === activeTabId)`** 即可，`v-bind` 会自动把新值传下去。**零侵入通用组件。**

---

## 4. 标签与左树、URL 的联动设计

现状是「URL `query.templateId` ⇒ `selected` computed ⇒ 右区整体替换」。改成标签后，需要重新定义谁是状态源：

| 关系 | 设计 |
|---|---|
| 状态源 | **标签池的 `activeTabId`** 为主，`route.query.templateId` 降级为「可分享/可刷新的入口参数」 |
| 左树点击模板 | 已开标签 → 激活；未开 → 新开并激活（与规则列表「双击开、单击切回」的语义等价：这里单击即开） |
| 左树高亮 | `:current-node-key` 指向**当前激活标签**对应的节点（现状指向 `selected`，语义连续） |
| URL 同步 | 激活标签时 `router.replace({ query: { ...route.query, templateId } })`，保留刷新可恢复能力 |
| 反向同步 | `watch(route.query.templateId)` → 命中已开标签则激活（外部链接 / 手动改 URL） |
| 任务 id 变化 | 切到**另一个数据文件**时标签池必须清空（标签属于旧 taskId，无意义）⇒ `watch(props.taskId)` 里先清池再重建 |

**面板池是全局 store**（`panelStore.panels`），跨页面存活 ⇒ 切到别的页再回来、同一 taskId 时标签保留（与规则列表一致）；换 taskId 时清空（见上）。

---

## 5. 轮询的第二个来源

`TaskProjectDetailPage.vue:74` 自己还有一条 2.5 秒轮询（`load()` 末尾 `setTimeout(load, 2500)`），用于刷新工程树状态。

- 这是**页面级单条**轮询，与标签数量无关 ⇒ 不放大，**保持不变**
- 但它与标签内 1 秒轮询同时存在时，会各自独立请求；两者数据源不同（工程树 vs 任务详情），不冲突
- `TaskFileDetailPage` 的 1 秒轮询已在 `!isActive` 时停（终态任务不轮询），绝大多数详情页其实是静态的 ⇒ 实际放大风险比理论值低

---

## 6. 空态与三态互斥

规则列表用 `showTabPanel` + `v-if="!showTabPanel"` 实现「标签页 / 详情 / 空态」三态互斥（`RuleProjectWorkspace.vue:219-222`）。数据详情页对应两态：

| 状态 | 条件 | 展示 |
|---|---|---|
| 有标签 | `taskDetail.tabs.length > 0` | `<TabPanel panel-key="taskDetail" />` |
| 无标签 | 未开任何模板 | `el-empty`「请选择模板」 |

左树的 `TEMPLATE` 节点点击会立即开标签 ⇒ 空态只在「树里没有任何可判读模板」时出现。

---

## 7. 关键证据

| 事实 | 出处 |
|---|---|
| 列表页跳转详情 | `pages/task/TaskFileManagementPage.vue:846-852` |
| 路由指向包装页 | `router/routes.js:36-41` |
| 返回按钮被 `!embedded` 挡住 | `pages/task/TaskFileDetailPage.vue:564`、`:840` |
| 包装页恒传 `embedded` | `pages/task/TaskProjectDetailPage.vue:118-124` |
| 无路由直接渲染 `TaskFileDetailPage` | `router/routes.js` 全文无引用 |
| 树的切模板靠 query | `pages/task/TaskProjectDetailPage.vue:50-53` |
| `selected` 三级回退 | `pages/task/TaskProjectDetailPage.vue:27-31` |
| 右区单实例 + `:key` 重建 | `pages/task/TaskProjectDetailPage.vue:118-124` |
| 后端树契约 | `backend/.../submission/TaskDetailTreeService.java:78-79`、`TaskSubmissionTree.java:114` |
| 规则列表标签页接入 | `pages/template/RuleProjectWorkspace.vue:719-724` |
| 标签池定义 | `stores/layout/panelStore.js:27` |
| `panelKey` 白名单 | `components/layout/TabPanel.vue:17` |
| 组件注册表 | `data/viewRegistry.js:17-26` |
| `v-show` 常驻（不是 keep-alive） | `components/layout/TabPanel.vue:289` |
| 详情页 1 秒轮询链 | `pages/task/TaskFileDetailPage.vue:435-459`、`:477-522` |
| `canQueryTask` 口径 | `pages/task/TaskFileDetailPage.vue:51` |
| keep-alive 专用钩子 | `pages/task/TaskFileDetailPage.vue:546-557` |
| 工程树 2.5 秒轮询 | `pages/task/TaskProjectDetailPage.vue:74` |
| `panelKeys` 仅用于布局持久化 | `stores/layout/panelStore.js:6`、`:126/158/177` |

---

## 8. 方案取舍汇总

| 需求 | 采纳方案 | 否决的替代 |
|---|---|---|
| R1 返回按钮 | 包装页左树标题栏加按钮（D2） | 放右区每个标签内（重复 N 个）；放内容组件里靠 `embedded` 切换（死代码分支，语义绕） |
| R2 多标签 | 复用 `TabPanel` + 新增 `taskDetail` 面板池 + `viewRegistry` 注册 `TaskFileDetail`（D1） | 自建轻量标签栏（要重写拖拽 + 右键菜单 + 关闭钮，重复代码）；改 `TabPanel` 为 keep-alive（影响规则列表草稿保留） |
| R3 轮询 | `active` prop + watch（仅激活标签轮询）（D3） | 全标签轮询（放大请求）；`provide/inject` 广播（改通用组件） |
| 标签标题 | 仅模板名，悬浮显示完整路径（D4） | 加状态点 / 加任务号（用户已否） |
