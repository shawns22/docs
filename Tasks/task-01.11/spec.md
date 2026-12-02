# task-01.11 任务规格：数据详情页返回入口 + 模板详情多标签

状态：✅ 已闭环（2026-12-02）
关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | 代码基线：前端 `de5d5bf`
> 本文档为执行前快照；实际落地与本文的差异见文末「§9 实施后差异」。

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.1 task-01.11 行（已立项）
- 用户需求（2026-12-02 会话）两条：
  1. 数据列表每行「详情」跳转到详情页，**详情页没有返回按钮**，需选定位置加上
  2. **数据详情页参考规则列表做成标签页**，可切换不同 template 的详情
- 用户拍板四项（见 §3 D1~D4）
- 既有实现依据：
  - 前端 `src/renderer/src/pages/task/TaskProjectDetailPage.vue`（详情页包装：左树 + 右单详情）
  - 前端 `src/renderer/src/pages/task/TaskFileDetailPage.vue`（详情内容：1 秒轮询、结果树、检查器）
  - 前端 `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（规则列表，task-02.1 的标签页实现）
  - 前端 `src/renderer/src/components/layout/TabPanel.vue`（通用标签容器）
  - 前端 `src/renderer/src/stores/layout/panelStore.js`（面板池）
  - 前端 `src/renderer/src/data/viewRegistry.js`（标签组件注册表）
  - 前端 `src/renderer/src/router/routes.js`（`TaskFileDetail` 路由）
  - 后端 `.../task/submission/TaskDetailTreeService.java` + `TaskSubmissionTree.java`（工程树契约，只读）

## §0b 接手的前置问题

- 无前置问题。看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 与本任务无文件重叠。
- 与 fix-24 / fix-25 无重叠：fix-24 落 `pages/task/TaskFileManagementPage.vue`（列表页），fix-25 落 `pages/template/**`。本任务落 `pages/task/TaskProjectDetailPage.vue` + `pages/task/TaskFileDetailPage.vue` + `components/layout/TabPanel.vue` + `stores/layout/panelStore.js` + `data/viewRegistry.js`。
- **共享文件注意**：`TabPanel.vue` / `panelStore.js` / `viewRegistry.js` 是跨页共用文件，本次只做**加法**（白名单加一项、面板池加一项、注册表加一项），不改既有 4 个使用方（`sidebar` / `main` / `bottom` / `templateEdit`）的任何行为。

---

## §1 任务目标

### 1.1 做什么

**R1：返回入口**
在数据详情页左侧「判读工程」面板的标题栏加一个「返回列表」按钮，点击回到数据列表页（`name: 'TaskFileManagement'`）。全页唯一一处，不随标签重复。

**R2：右区改多标签**
右区从「单详情实例」改为标签容器：

- 本次判读涉及的每个 template（工程树的 `TEMPLATE` 叶子）可开成一个标签
- 标签交互与「规则列表」页的模板标签一致：卡片样式、拖拽排序、右键菜单（关闭 / 关闭其他 / 关闭全部）、每标签关闭钮
- 左侧树点击 `TEMPLATE` 节点 = 未开则新开并激活，已开则切换过去
- 首屏自动打开「当前 URL 指定 / 首个可判读模板」那一个
- 标签标题 = 模板名（悬浮显示完整路径）

**R3：轮询收敛**
标签内容常驻不卸载 ⇒ 必须让**非激活标签停止轮询**，避免 N 个标签 N 份 1 秒轮询。

### 1.2 什么算成

- 数据详情页左树标题栏可见「返回列表」按钮；点击回到数据列表页
- 右区顶部出现标签栏；点击左树不同模板节点会新开/切换标签；标签可关闭、拖拽排序、右键批量关闭
- 首屏只打开一个标签（URL `templateId` 指定的，或首个可判读模板）；打开更多标签时，非激活标签**不发请求**
- 标签间切换：已加载内容不闪空、不重置（阶段筛选、检查器展开态等页面内状态在切走再切回后保留）
- 左树高亮始终指向当前激活标签对应的节点；切换标签后 URL `query.templateId` 同步更新，刷新页面后停留在同一标签
- 切到**另一个数据文件**（taskId 变化）时旧标签被清空，不串数据
- `npm run lint` 无新增 error、`npm run build` EXIT=0、**人工眼验通过**

### 1.3 本任务不碰

- 不改后端（工程树契约已足够，零后端改动）
- 不改数据列表页（`TaskFileManagementPage.vue`）—— 包括它的筛选/分页状态保持问题（见 §7 风险表备注）
- 不改 `TaskFileDetailPage` 内部功能（结果树、阶段筛选、检查器、预览报告、刷新）
- 不改左侧「判读工程」树的行为（层级、图标、状态色、右键等）
- 不改 `TabPanel` 的既有 4 个面板（`sidebar` / `main` / `bottom` / `templateEdit`）的任何行为
- 不做标签持久化（刷新即丢，与规则列表 `templateEdit` 池一致）
- 不做「标签拖出成新窗口」「标签跨数据文件合并」等高级形态

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | R1 返回入口 | 左树标题栏加「返回列表」 | `TaskProjectDetailPage.vue` 改动 | 按钮可见、点击回列表（人工眼验） | §2、§4、§5.1 |
| F2 | R2a 标签基础设施 | 新增 `taskDetail` 面板池 + 注册详情组件 + 放行 panelKey | `panelStore.js`、`viewRegistry.js`、`TabPanel.vue` 改动 | 新面板池可用、既有 4 面板零回归 | §2、§4、§5.2 |
| F3 | R2b 标签接线 | 左树开标签 / 激活 / URL 同步 / 清池 | `TaskProjectDetailPage.vue` 改动 | 开·切·关·排序·批量关全部正常，URL 与高亮同步（人工眼验） | §5.2、§5.3 |
| F4 | R3 轮询收敛 | `active` prop + 失活停轮询 + 激活恢复 | `TaskFileDetailPage.vue` 改动 | 开 N 个标签仅 1 份轮询；切回标签数据刷新 | §5.4 |
| F5 | 验证与收口 | lint / build / 眼验 / 文档回填 / 单任务提交 | commit hash + 文档回填 | 全绿 + 眼验通过 + hash 回填 | §6、§7 |

> 涉及 UI 行为的流程，验收判据必须标注「（人工眼验）」；`lint` / `build` 全绿不等于界面行为正确。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户 R1 | 「详情页没有返回按钮，需要选定一个位置加上」 | `TaskFileDetailPage.vue:564` 有按钮但 `v-if="!embedded"`；包装页恒传 `embedded` ⇒ 永不显示 | 按钮加在包装页左树标题栏（D2）；内容组件的 `!embedded` 分支**保留不动**（未来可能直接路由到内容组件），不删不改 |
| 用户 R2 | 「参考规则列表做成标签页可切换不同 template 的详情」 | 规则列表右区是 `<TabPanel panel-key="templateEdit">`；数据详情页右区是单实例 `<TaskFileDetailPage embedded>` | 复用 `TabPanel`，新增独立面板池 `taskDetail`（D1） |
| 用户 D1 | 保留左树，右区改标签页 | 左树是 `TEMPLATE` 节点的唯一来源，兼作「开标签」的入口 | 左树保留，语义从「切换右区内容」变为「打开/激活标签」 |
| 用户 D3 | 仅激活标签轮询 | `TabPanel` 用 `v-show` 而非 keep-alive ⇒ `onActivated/onDeactivated` 不触发，现有失活停轮询机制失效 | `TaskFileDetailPage` 新增 `active` prop，`canQueryTask()` 纳入判断，`watch(props.active)` 负责停/启 |
| 用户 D4 | 标签标题仅模板名 | 树节点 `name` 即模板名；同名模板可能出现在不同工程下 | 标题用 `name`，`title` 属性补完整路径（不违反 D4） |
| 后端契约 | — | `TaskSubmissionTree.Node` 含 `key/type/name/taskId/templateId/templateRevision/status/rules/children`；`TEMPLATE` 叶子 = 一个模板的一次判读 | 标签数据源 = `TEMPLATE` 叶子，标签身份键 = `taskId`（详情取数依据） |
| 规则列表实现 | — | `panelStore.panels.templateEdit` + `viewRegistry.CurrentTemplateEditor` + `TabPanel` 白名单 | 同构照搬三处扩展点，新增 `taskDetail` / `TaskFileDetail` |

**出入**：无文档与代码冲突。用户的 R2 表述「参考规则列表」与规则列表的实际结构（左树 + 右标签）一致，按 D1 落地。

---

## §3 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 页面结构 | A：保留左树、右区改标签；B：去掉左树、整页纯标签 | **用户选 A** —— 保留左树；左树兼作「打开标签」入口（否则没有开标签的途径） |
| D2 | 返回按钮位置 | A：左树「判读工程」标题栏；B：右侧内容头部；C：页面左上角浮动 | **用户选 A** —— 全页唯一一处，不随标签重复；B 会导致每个标签各一个返回按钮 |
| D3 | 轮询策略 | A：仅激活标签轮询；B：全部标签都轮询 | **用户选 A** —— 标签常驻 ⇒ 全轮询会让请求量随标签数线性放大 |
| D4 | 标签标题 | A：模板名 + 状态点；B：仅模板名；C：模板名 + 任务号 | **用户选 B** —— 与规则列表的模板标签一致 |
| D5 | 标签池归属 | A：复用 `templateEdit` 池；B：新增 `taskDetail` 池 | **B（实现侧判定）** —— `templateEdit` 池承载规则列表的模板编辑器，混用会与规则列表互相污染（`RuleProjectWorkspace.vue:660-662` 已有按 templateId 清理的逻辑） |

---

## §4 实施范围

### 新建

- `docs/Tasks/task-01.11/{issue,analysis,spec,tasks}.md`（本任务过程稿）

### 改动（前端仓 `frontend/flight-platform-frontend/`）

- `src/renderer/src/pages/task/TaskProjectDetailPage.vue`（F1 + F2 + F3 的主战场）
  - F1：左树 `<header>` 加「返回列表」按钮
  - F3：标签池读写、开标签/激活/去重、`activeTabId` watch、URL 同步、taskId 变化清池、树高亮改指向激活标签、右区改 `<TabPanel panel-key="taskDetail">` + 空态互斥
- `src/renderer/src/pages/task/TaskFileDetailPage.vue`（F4）
  - 新增 `active` prop（默认 `true`，向后兼容）
  - `canQueryTask()` 纳入 `active`
  - `watch(props.active)`：失活 → `pauseQueries()`；激活 → 非 entry 模式 `loadPage()`（保留页面内容，仅刷数据）
- `src/renderer/src/stores/layout/panelStore.js`（F2）
  - `panels` 新增 `taskDetail: { tabs: [], activeTabId: null }`
  - **不动** `panelKeys`（只用于布局持久化，`templateEdit` 也不在其中）
- `src/renderer/src/data/viewRegistry.js`（F2）
  - 注册 `TaskFileDetail: markRaw(TaskFileDetailPage)`
- `src/renderer/src/components/layout/TabPanel.vue`（F2）
  - `panelKey` validator 白名单加 `'taskDetail'`（**仅此一行**，不改其余逻辑）

### 测试改动

无（项目无前端单测框架；用 lint + build + 人工眼验覆盖）

### 禁区外存量改动

工作树中已有他人在途改动，本任务**不得触碰**：

- `src/renderer/src/components/drawing/DrawingToolbar.vue`（用户自行调整工具栏高度）
- `src/renderer/src/pages/task/TaskFileManagementPage.vue`（用户自行改「机号」→「飞机号」等）

---

## §5 关键行为契约

### 5.1 F1 返回入口

1. 左树标题栏「判读工程」左侧出现「返回列表」按钮（带 `ArrowLeft` 图标）
2. 点击 → `router.push({ name: 'TaskFileManagement' })`
3. 该按钮**不随标签切换而变化**（它在包装页头部，与标签内容无关）
4. `TaskFileDetailPage` 内的 `v-if="!embedded"` 返回按钮**保持现状不动**（当前为死代码分支；本次不清理，避免误伤未来直接路由到内容组件的场景）

### 5.2 F2/F3 标签行为

1. **标签身份**：一个标签 = 一个 `TEMPLATE` 叶子；身份键 = `leaf.taskId`
2. **开标签**：
   - 左树点击 `TEMPLATE` 节点：已存在同 `taskId` 标签 → 激活；否则新建标签并激活
   - 点击非 `TEMPLATE` 节点（工程/文件夹）→ 维持现状（`select()` 对非 TEMPLATE 直接 return，不开标签）
3. **首屏**：树加载完成后，若尚未打开任何标签 → 自动打开「`route.query.templateId` 匹配的叶子，否则第一个带 `taskId` 的叶子」；已打开则激活它
4. **切换**：点标签 → `activeTabId` 变化 → 左树高亮跟随、URL `query.templateId` 同步、内容区 `v-show` 切换（不卸载 ⇒ 页面内状态保留）
5. **关闭**：标签 X / 右键「关闭」/「关闭其他」/「关闭全部」；关闭非激活标签不影响当前内容；关闭激活标签后激活相邻标签（`panelStore.removeTab` 已实现该回退）
6. **任务切换**：`props.taskId` 变化 ⇒ **先清空 `taskDetail` 标签池**再加载新树（否则旧数据文件的标签会串在新页面里）
7. **空态**：标签池为空时，右区显示 `el-empty`「请选择模板」（沿用现有文案）
8. **URL 反向同步**：`route.query.templateId` 变化（手动改 URL / 外部链接）→ 若命中已开标签则激活它

### 5.4 F4 轮询收敛

1. `TaskFileDetailPage` 新增 prop `active`（Boolean，默认 `true`）
2. `canQueryTask()` = `pageActive && !document.hidden && props.active !== false`
   ⇒ 非激活标签的 `schedulePolling()` 直接返回，不再续期；在途请求由 `pauseQueries()` 的 `requestSerial += 1` 作废
3. `watch(() => props.active)`：
   - 变 `false` → `pauseQueries()`（停轮询 + 作废在途响应 + 清 `refreshing`）
   - 变 `true` → `loadPage({ entry: false })`（**非 entry 模式**：不清空页面、不重置阶段筛选/检查器，只拉最新数据并恢复轮询）
4. 标签首次渲染时 `active` 必须正确（包装页在 `addTab` 之后**立即**同步一次 `active` 标志，不能只靠异步 watch）
5. 任务处于终态时详情页本就不轮询（`isActive` 为 false）⇒ 实际请求放大主要发生在「判读中」阶段

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 编译 | `npm run lint`（前端仓根） | EXIT=0；**存量 7 个 error 需注明**（`treeContextMenu.js` 3 / `TemplateConditionProperties.vue` 1 / `RuleProjectTree.vue` 3，由 `621f3c3` 引入），本次改动**不得新增** error |
| 构建 | `npm run build` | EXIT=0 |
| 实测 1 | 数据列表点任一「详情」 | 进入详情页，左树标题栏可见「返回列表」 |
| 实测 2 | 点「返回列表」 | 回到数据列表页 |
| 实测 3 | 进入详情页 | 右区出现标签栏，恰好 1 个标签（当前模板），左树高亮该节点 |
| 实测 4 | 点左树另一个模板节点 | 新开第 2 个标签并激活；左树高亮切到该节点；URL `templateId` 更新 |
| 实测 5 | 点第 1 个标签 | 切回；**页面内容不闪空**，阶段筛选/检查器展开态保留 |
| 实测 6 | 标签上悬停/拖拽/右键 | 拖拽可排序；右键有「关闭 / 关闭其他 / 关闭全部」；X 可关单个 |
| 实测 7 | 打开 3 个标签，DevTools Network 观察 | **仅激活标签**有 1 秒轮询请求，非激活标签无新请求 |
| 实测 8 | 切走再切回某标签 | 该标签数据刷新为最新（进行中的任务进度有变化） |
| 实测 9 | 地址栏改 `templateId` 并回车 | 对应标签被激活 |
| 实测 10 | 刷新页面 | 停留在同一标签 |
| 实测 11 | 从数据列表另开一个数据文件的详情 | 标签池已清空，无上一个文件的标签残留 |
| 回归 | 规则列表页标签（`templateEdit` 池） | 开/切/关/拖拽/右键全部照旧，零回归 |
| 回归 | ICD 页面 / 侧栏 / 底部面板标签 | 照旧 |
| 回归 | 详情页内部：刷新、预览报告、结果树双击属性、右键菜单、检查器最大化 | 照旧 |

---

## §7 风险

| 风险 | 处置 |
|---|---|
| `TabPanel` / `panelStore` / `viewRegistry` 是跨页共用文件，改动可能波及规则列表与 ICD | 只做**加法**（白名单加一项、面板池加一项、注册表加一项），不改既有 4 个面板的行为；F5 必做规则列表 + ICD 回归 |
| 标签常驻 ⇒ 内存占用上升（N 个详情实例各持一份结果树数据） | 判读结果体量与单页相同，N 通常 ≤ 5；关闭标签即释放。超过阈值由用户另行拍板 |
| `v-bind="tab.data"` 传 `active` 依赖 `tab.data` 是响应式对象 | `panelStore.panels` 是 `reactive`，`tabs` 内的对象访问时即被代理；实施时需实测「切标签后非激活标签确实停轮询」，不能只看代码 |
| `active` prop 传进 `TaskFileDetailPage` 会与既有 props 命名冲突 | 现有 props 为 `taskId` / `embedded` / `templateRevision`，无 `active`；新增安全 |
| 首屏自动开标签的时序（树未加载完 vs 路由已带 templateId） | 以「树加载完成」为触发点；URL 带的 `templateId` 优先；两者都取不到则不开标签，走空态 |
| 关掉激活标签后 `activeTabId` 为空 → 内容区空白 | `panelStore.removeTab` 已把 `activeTabId` 回退到相邻标签；全关完则 `activeTabId = null` ⇒ 空态分支须处理 `null` |
| 列表页筛选/分页在返回后丢失（组件重新挂载，只恢复 `viewMode` 与树宽） | **本次不处理**（不在需求内，且改它要动列表页 = fix-24 范围）。如需一并解决，另行立项 |
| `TaskFileDetailPage` 存在 `!embedded` 死分支（无路由直接渲染它） | 保留不动，避免误伤未来场景；本次只在包装页加按钮 |

---

## §8 待澄清项

- 无阻塞性澄清项（D1~D5 已拍板）。
- 非阻塞移交项：数据列表页的筛选/分页状态在「详情 → 返回」后不保留（组件重新挂载，仅恢复视图模式与左树宽度）。不在本任务范围，如需处理另立 fix 编号。

---

## §9 实施后差异

### 9.1 实施结果概览

前端提交：`dce41fd`（5 个文件：`TaskProjectDetailPage.vue` / `TaskFileDetailPage.vue` /
`panelStore.js` / `viewRegistry.js` / `TabPanel.vue`）

验证：`npm run lint` 7 errors **全为存量**（`treeContextMenu.js` 3 + `TemplateConditionProperties.vue` 1 +
`RuleProjectTree.vue` 3，与本次改动的 5 个文件无关）；`npm run build` EXIT=0（18.63s）；
用户人工眼验通过（11 项实测 + 规则列表 / ICD 回归）。

### 9.2 与 spec 描述的差异（4 处，均为实施中的必然修正）

| # | spec 原定 | 实施改为 | 原因 |
|---|---|---|---|
| 1 | §5.2-7「标签栏 / 空态互斥」用 `v-if` + `v-else` | 两个都用 `v-show` | `TabPanel` 必须**常驻**（`v-if` 会整个销毁它，内层标签内容随之卸载，切回时页面内状态全丢）；而 `v-else` 规则要求前面必须是 `v-if`/`v-else-if`，`v-show` 不满足 ⇒ eslint `vue/valid-v-else` 报错 |
| 2 | §5.4-6 URL 反向同步「命中**已开**标签则激活」 | 命中就**开或激活** | 手改地址栏 / 外部链接指向一个未打开的模板时，不开标签等于「改了地址没反应」，与用户直觉不符；已开时行为不变（只激活） |
| 3 | §5.4-3「树高亮指向激活标签」 | 拆成 `activeNode`（激活标签对应节点）+ `fallbackNode`（兜底：URL → 路由 taskId → 首个可判读模板），高亮 = `activeNode \|\| fallbackNode` | 原 `selected` computed 把「URL 推导」和「兜底」混在一起，标签页化后 URL 与激活标签可能不一致（关掉标签后 URL 仍指着已关的模板），必须拆开，**激活标签才是权威** |
| 4 | §5.2-3「首屏自动打开标签」 | 触发点定在**树加载成功回调内**（`load()`），不是路由 ready | 树的叶子节点是开标签的前提，路由 ready 时树还没到 |

### 9.3 按 spec 保留未动的项

- `TaskFileDetailPage` 的 `v-if="!embedded"` 返回按钮分支（`:564` / `:840`）**保持原样** —— 按 spec §5.1-4，它是给「独立路由直接渲染详情内容」预留的，本次不清理
- `panelKeys` 导出未加 `taskDetail`（只用于布局持久化，`templateEdit` 也不在其中）—— 同 spec §4
- 列表页筛选 / 分页状态在返回后丢失 —— 按 spec §7 不在本任务范围，已登记为移交项

### 9.4 实施中确认的副作用（已接受）

**注册表静态引入 ⇒ 详情页组件进主 chunk**。`viewRegistry.js` 是静态 import，`TaskFileDetailPage`
随之进入主包（主 chunk +约 100KB 未压缩；`TaskProjectDetailPage` 的独立 chunk 从 ~100KB 缩到 10.8KB）。

核实结论：这是**项目既有模式**而非本次引入 —— task-02.1 加入的 `CurrentTemplateEditor` 本来就在主 chunk 里
（构建产物中可查到 3 处引用）。故保持一致，不改为「手动赋 `tab.component` 绕开注册表」。

若后续主包体积成为问题，可统一处理（把 `viewRegistry` 改为动态 import），属独立议题。

### 9.5 未采纳的替代方案

- **改 `TabPanel` 用 `keep-alive` 替换 `v-show`** —— 会改变通用组件的挂载语义，影响规则列表的草稿保留（task-02.1 的核心行为），否决
- **在 `TaskFileDetailPage` 内部用 `provide/inject` 广播激活态** —— 需改通用 `TabPanel` 并给每个 tab 单独的 provider，侵入 4 个既有使用方；改用 `tab.data.active` + `v-bind` 下传，**通用组件零改动**，采纳
- **`TaskFileDetailPage` 直接监听 `onActivated`** —— `v-show` 不是 keep-alive，钩子不触发，不可行
