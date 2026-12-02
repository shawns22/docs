# fix-31 任务规格：数据列表批量勾选与执行入口

状态：**✅ 已闭环**（2026-12-02：用户眼验通过，代码已提交 09469e9）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## §0a 上游依据

用户需求（2026-12-02，原文）：

> 「在数据列表的表格改为带勾选框的，勾选框放在第一列机型开头；在表格上方增加一行：1.增加一个区域显示三个复选框（分别是BAU、ISR、Maint）功能暂时不做；以及一个执行按钮，这个先置灰，置灰时鼠标悬浮显示需要勾选数据文件，只有勾选框有选中时才可以点击；勾选具体文件时，会在按钮后边显示选中了几个数据文件；点击后弹出一个对话框，以表格形式简单显示选中的文件名和对应的规则详情；下方有个取消和确认按钮」

补充布局口径（用户随后给出截图指正，原文）：

> 「新增的这一行，在树形工作区中，直接显示到图一的这个区域，和这个已有的内容做一个竖线间隔就行，列表模式还是新增一行显示」

截图指认区域 = 树形模式下表格上方的**面包屑行**（`list-head` → `.breadcrumb`，显示「机型1 机型下全部飞机号」处）。

### 调研结论（2026-12-02 读真实代码）

| 项 | 事实 |
|---|---|
| 主战场文件 | 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（单文件承载双视图：树形工作区 + 列表模式） |
| 表格 | `el-table`，`row-key="dataId"`，`:data="items"`，行高已压至 28px（fix-24） |
| 首列 | `el-table-column label="机型" prop="planeType" width="90" align="center"`（**当前无勾选列**） |
| 树形表头行 | `.list-head`（`v-if="viewMode === 'tree'"`）内含 `.breadcrumb`，即截图指认区域 |
| 列表模式表头 | **无** `.list-head`（列表模式下不渲染面包屑行）—— 用户要求「列表模式还是新增一行显示」 |
| 行数据 | 后端 `TaskFileItem`：`dataId` / `dataName` / `ruleProjectName`（fix-27 加）/ `judgeSummary` / `rules` |
| 规则详情列 | fix-27 已改为「图标 + 规则工程名」，点击弹 `rule-modal`（可缩放规则明细弹层） |
| 行内执行按钮 | fix-27 在「操作」列首位已有「执行（预留入口）」图标按钮，本任务**保留** |
| 轮询 | 页面有 10 秒 `setInterval` 轮询 `loadPage()`，会整体替换 `items` 数组 |
| 项目既有选择列写法 | `type="selection"` + `reserve-selection` 见 `RedundancyPeerMultiAddDialog.vue` 等 7 处 |

### 与既有实现的耦合核实

- **勾选框不放在独立列**：用户明确要求「勾选框放在第一列机型开头」⇒ 用 `el-table-column` 的 `#default` 插槽在**机型列内部**渲染 `el-checkbox`，**不是** `type="selection"` 独立列。因此**不能**依赖 el-table 内置的 selection-change 机制，需自管选中集合。
- **10 秒轮询会替换 `items`**：勾选状态必须按 `dataId` 存在组件外层（`Set`），否则每次轮询后勾选被清空、无法完成批量操作（用户已拍板 D1 跨页保留）。
- **`row-click` 冲突**：表格已有 `@row-click="selectRow"`，勾选框点击必须 `@click.stop` 阻止冒泡，否则点勾选会同时触发行选中（行选中会写 `ctxMenu.file`，虽不弹菜单但状态被污染）。
- **现有 tooltip 均为非禁用态**：`el-tooltip` 包 `disabled` 按钮时，Element Plus 的 disabled 按钮不派发鼠标事件，tooltip 不显示 ⇒ 置灰提示需用 `<span>` 包住 disabled 按钮（Element Plus 官方推荐做法），或改用 `el-tooltip` 外层包裹 + `disabled` 样式。

## §0b 接手的前置问题

无前置问题。本次为用户新提功能需求，不涉及看板 §4.2 已登记的 fix-02 / fix-03 / fix-22。

## §1 任务目标

### 1.1 做什么

1. 数据列表表格的**机型列开头**加行勾选框，支持多选数据文件。
2. 表格上方新增一行操作区（**树形模式**：并入面包屑行右侧，中间加竖线分隔；**列表模式**：独立新增一行）：
   - 三个复选框（BAU / ISR / Maint）—— **功能本期预留，不实现**；
   - 一个「执行」按钮：无选中时置灰，悬浮提示「需要勾选数据文件」；有选中时可点击；
   - 按钮后显示「已选中 N 个数据文件」。
3. 点击「执行」弹出对话框，以表格形式简单展示选中文件的**文件名**与**规则详情**（规则工程名），底部「取消」「确认」按钮。

### 1.2 什么算成

- 机型列每行左侧有勾选框，勾选/取消即时生效，计数同步更新；
- 树形模式：操作区与面包屑同行，面包屑与操作区之间有竖线分隔；
- 列表模式：表格上方独立一行显示操作区；
- 0 选中时「执行」按钮为灰，悬浮显示「需要勾选数据文件」；≥1 选中时可点；
- 按钮后显示「已选中 N 个数据文件」，N 随勾选实时变化；
- 翻页 / 10 秒轮询 / 筛选变更后，勾选与计数**不丢**；
- 点「执行」弹出对话框，表格列出每个选中文件的文件名与规则详情（未判读显示「—」）；
- 「取消」关闭弹窗且不动勾选；「确认」关闭弹窗并提示功能预留；
- `npm run lint` 无新增 error、`npm run build` EXIT=0；**人工眼验通过**（UI 行为改动，静态检查全绿 ≠ 对）。

### 1.3 本任务不碰

- **后端零改动**：行数据已有 `dataName` / `ruleProjectName`（fix-27 已下发），本任务不需要新接口。
- **BAU / ISR / Maint 三个复选框的功能**：只渲染 UI，勾选不触发任何行为（用户明确「功能暂时不做」）。
- **「执行」的真实业务**：只做入口 + 对话框展示，确认后仅提示预留，不发起任何请求。
- 行内「执行」图标按钮（fix-27）：**保留不动**。
- 列表页的列序、筛选、分页、排序、树视图、右键菜单、规则明细弹层（`rule-modal`）：**不动**。
- 判读聚合口径、任务详情页、其他页面：**不动**。

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 组件层 | 抽出批量操作区组件（复选框区 + 执行按钮 + 选中计数），两处布局复用 | 新增 `components/TaskFileBatchBar.vue` | 组件可独立渲染，三复选框可勾选，执行按钮置灰态与提示正确（人工眼验） | §4.1 |
| F2 | 表格勾选 | 机型列开头加勾选框，选中集合按 dataId 自管 | 列表页表格与状态改造 | 勾选/取消即时生效，不误触发行点击（人工眼验） | §4.2 |
| F3 | 布局接入 | 树形：面包屑行右侧 + 竖线分隔；列表：独立新增一行 | 列表页模板改造 | 两种视图布局符合截图口径（人工眼验） | §4.3 |
| F4 | 执行对话框 | 弹窗表格展示文件名 + 规则详情，取消/确认 | 列表页弹窗与交互 | 弹窗内容正确、取消/确认行为正确（人工眼验） | §4.4 |

## §2 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户 | 「勾选框放在第一列机型开头」 | 首列为「机型」`width=90` `align="center"`，无勾选列 | 机型列 `#default` 插槽内置 `el-checkbox`，列宽 90 → 调整以容纳勾选框（D2） |
| 用户 | 「在表格上方增加一行」+ 截图指认 | 树形有 `.list-head` 面包屑行；列表模式无 | 树形并入面包屑行右侧（竖线分隔）；列表独立新增一行（D3） |
| 用户 | 「三个复选框（BAU、ISR、Maint）功能暂时不做」 | — | 仅渲染，不绑定业务行为（D4） |
| 用户 | 「置灰时鼠标悬浮显示需要勾选数据文件」 | 项目既有 tooltip 全包非禁用按钮 | `el-tooltip` 包 `<span>` 壳，壳内放 disabled 按钮（EP 官方推荐，disabled 按钮自身不派发鼠标事件） |
| 用户 | 「勾选具体文件时，会在按钮后边显示选中了几个数据文件」 | — | 按钮右侧显示「已选中 N 个数据文件」，N=0 时不显示（D5） |
| 用户 | 「弹出对话框，以表格形式简单显示选中的文件名和对应的规则详情」 | 行数据有 `ruleProjectName` | 弹窗两列：文件名 + 规则详情（规则工程名，未判读显示「—」） |
| 用户 | 「下方有个取消和确认按钮」 | — | 取消=关闭弹窗不动勾选；确认=关闭弹窗 + 提示预留（D6） |

## §3 决策点（已确认）

| # | 决策 | 结论 | 来源 |
|---|---|---|---|
| D1 | 勾选状态跨页/轮询是否保留 | **保留**（按 `dataId` 存于组件级 `Set`）。备选：仅当前页——否决，10 秒轮询会频繁清空勾选，用户几乎无法完成批量选择 | 用户拍板 |
| D2 | 勾选框位置 | **机型列内部开头**（`#default` 插槽），非独立 `type="selection"` 列。机型列宽 90 → 112 以容纳勾选框 | 用户拍板 + 实现侧 |
| D3 | 两种视图的布局 | 树形：并入 `.list-head` 面包屑行右侧，中间加竖线分隔（照截图）；列表：表格上方独立新增一行 | 用户拍板（含截图指正） |
| D4 | BAU/ISR/Maint 行为 | 仅 UI，勾选无业务副作用；不做与表格的联动过滤 | 用户拍板（「功能暂时不做」） |
| D5 | 选中计数显示 | 按钮右侧「已选中 N 个数据文件」，N=0 时不显示该文案 | 用户拍板 |
| D6 | 对话框确认行为 | 取消=关闭且保留勾选；确认=关闭 + `ElMessage` 提示「执行功能暂未开放」。备选：仅关闭不提示——否决，无反馈会让用户以为已执行 | 用户拍板 |
| D7 | 行内「执行」按钮 | **保留**（fix-27 产物，不动） | 用户拍板 |
| D8 | 弹窗列 | 文件名 + 规则详情（规则工程名）。备选含结论/逐条规则——否决，用户要「简单显示」 | 用户拍板 |

## §4 实施范围

**唯一实施对象**：前端仓 `frontend/flight-platform-frontend/`，**后端零改动**。

### 4.1 F1 新增组件

新文件：`src/renderer/src/pages/task/components/TaskFileBatchBar.vue`

- props：
  - `selectedCount`（Number）—— 选中数量，驱动按钮置灰与计数文案
  - `disabled`（Boolean，可选，默认 false）—— 执行按钮额外禁用条件
- emits：`execute`
- 结构：三个 `el-checkbox`（BAU / ISR / Maint，本地 `ref` 自管，**不 emit、不联动**）→ 「执行」按钮（`el-tooltip` + `<span>` 壳 + `disabled`）→ 选中计数文案
- 置灰提示文案：`需要勾选数据文件`

### 4.2 F2 表格勾选

列表页 `TaskFileManagementPage.vue`：

- 新增 `selectedIds = ref(new Set())`（**响应式 Set**：Vue 3 的 `ref` 包裹 `Set` 可被模板追踪；替换时整体赋新 Set 以触发更新）
- 机型列改为插槽渲染：`<el-checkbox :model-value="selectedIds.has(row.dataId)" @change="toggleRowSelect(row, $event)" @click.stop />` + 机型文字
- `toggleRowSelect(row, checked)`：按 `dataId` 增删 `selectedIds`
- **不**使用 el-table 内置 selection 机制（勾选框在自定义列内）

### 4.3 F3 布局接入

- 树形模式 `.list-head` 内：`面包屑` + `<span class="batch-divider" />`（竖线）+ `<TaskFileBatchBar />`
- 列表模式：`.list-head` 之外、`<el-table>` 之前新增一行 `<div class="batch-bar-row"><TaskFileBatchBar /></div>`
- 竖线样式：1px 竖线，颜色取 `#e1e8f2`（页面既有边框色），高 16~18px

### 4.4 F4 执行对话框

- `executeDialog` 状态：`visible` / `rows`（选中项的 `{ dataName, ruleProjectName }` 快照）
- 选中项快照来源：勾选时把行摘要存入 `selectedFiles`（`Map<dataId, { dataName, ruleProjectName }>`），保证跨页后仍能取到文件名与规则工程名（轮询会替换 `items` 行对象，不能只存 id）
- 弹窗：`el-dialog`，表格两列（文件名 / 规则详情），底部「取消」「确认」

## §5 关键行为契约

- **勾选不误触行**：勾选框 `@click.stop`，不触发表格 `@row-click`。
- **勾选跨页/跨轮询保留**：选中集合以 `dataId` 为键，与 `items` 数组替换解耦；行摘要另存 `selectedFiles` 快照 Map。
- **执行按钮可用性**：`selectedCount === 0` ⇒ disabled + tooltip「需要勾选数据文件」；>0 ⇒ 可点。
- **置灰提示可见性**：disabled 按钮不派发鼠标事件，tooltip 必须包在可接收事件的 `<span>` 外壳上。
- **计数文案**：`selectedCount > 0` 时显示「已选中 N 个数据文件」，为 0 时不显示。
- **弹窗内容来源**：从 `selectedFiles` 快照取（不读 `items`，因弹窗可能在别的页打开）。
- **BAU/ISR/Maint**：纯本地 UI 状态，勾选不改变 `selectedIds`、不触发查询、不影响表格。
- **取消 / 确认**：取消仅关闭弹窗（勾选保留）；确认关闭弹窗并提示预留（勾选保留，便于用户继续调整）。

## §6 验证方案

```bash
# V1 静态检查（新增 error 应为 0；存量 error 数量与 HEAD 基线一致）
cd frontend/flight-platform-frontend && npm run lint

# V2 构建
cd frontend/flight-platform-frontend && npm run build   # 期望 EXIT=0
```

人工眼验清单（UI 行为改动，静态检查全绿 ≠ 对）：

1. 树形工作区：表格上方面包屑行右侧出现「BAU / ISR / Maint」+ 执行按钮，与面包屑之间有竖线分隔（对照用户截图）
2. 列表模式：表格上方独立一行显示同一操作区
3. 机型列每行开头有勾选框，点击可勾选/取消，**不**触发整行选中态
4. 0 选中：执行按钮为灰，悬浮显示「需要勾选数据文件」
5. 勾选 2 个文件：执行按钮变可点，按钮后显示「已选中 2 个数据文件」
6. 切页 / 等 10 秒轮询：勾选与计数不丢
7. 点执行：弹窗表格列出 2 个文件的文件名 + 规则详情（未判读行规则详情为「—」）
8. 取消：弹窗关闭，勾选仍在
9. 再次打开 → 确认：弹窗关闭，提示「执行功能暂未开放」，勾选仍在
10. BAU / ISR / Maint 三个复选框：可勾选，但不触发任何表格变化

## §7 风险

| # | 风险 | 处置 |
|---|---|---|
| R1 | 10 秒轮询替换 `items` 导致勾选丢失 | 选中集合按 `dataId` 存于 `items` 之外（`selectedIds` / `selectedFiles`），与数据刷新解耦 |
| R2 | 自定义勾选框在 el-table 行内点击冒泡触发 `row-click` | `@click.stop` 阻止冒泡 |
| R3 | disabled 按钮不显示 tooltip | tooltip 外包 `<span>` 壳（EP 官方推荐做法） |
| R4 | 机型列加勾选框后宽度不足 | 列宽 90 → 112，并保留 `show-overflow-tooltip` |
| R5 | 弹窗打开时行对象已被轮询替换，取不到规则工程名 | 勾选时即快照 `{ dataName, ruleProjectName }` 到 `selectedFiles` |
| R6 | 选中项跨页时 `selectedFiles` 累积过期数据 | 取消勾选时同步从 Map 删除；本期不做「已删文件」清理（数据文件不会被删除） |
| R7 | BAU/ISR/Maint 无功能却易被误认为生效 | 本期仅渲染，不参与任何逻辑；文案与布局按用户指定，不额外加说明文字 |

## §8 待澄清项

无。

## §9 实施后差异

**实施完成（2026-12-02）**，F1~F4 全部通过。

### 实际改动

| 文件 | 改动 |
|---|---|
| `src/renderer/src/pages/task/components/TaskFileBatchBar.vue` | **新增**：BAU/ISR/Maint 三复选框 + 执行按钮（tooltip 包 `<span>` 壳）+ 已选计数 |
| `src/renderer/src/pages/task/TaskFileManagementPage.vue` | +142/−2：机型列插槽化（列宽 90→112）+ `selectedIds`/`selectedFiles` 双集合 + `toggleRowSelect` / `openExecuteDialog` / `confirmExecute` + 树形面包屑行竖线与组件 + 列表模式独立行 + 执行对话框 + 样式 |

### 与 spec 的差异

**D-a｜执行对话框未用 `class="batch-execute-modal"`。**
spec §4.4 写了该类名，实际实现中去掉了 —— 无配套样式即无作用，留空类名是死代码。`el-dialog` 保持默认结构（`append-to-body` + `width="720px"`），表格与 footer 用默认 EP 布局即可。样式仅保留 `.batch-execute-title` / `.batch-execute-footer`。

### 验证结果

| 项 | 期望 | 实测 |
|---|---|---|
| 本次两文件 eslint | 0 error 0 warning | **0 error 0 warning** ✅（初次有 2 个 prettier warning，已按单行格式修正） |
| 全仓 `npm run lint` error 数 | 与 HEAD 基线一致 | **7**（stash 掉本次改动后同样 **7**）⇒ 零新增 ✅ |
| `npm run build` | EXIT=0 | **EXIT=0**（41.49s，`TaskFileManagementPage` 产物 64.12 kB）✅ |
| 人工眼验 | 10 项逐条核验 | **用户眼验通过**（2026-12-02）✅ |

### 提交

| 仓库 | hash | 内容 |
|---|---|---|
| 前端 | `09469e9` `feat(task): 数据列表批量勾选与执行入口` | `TaskFileManagementPage.vue`（+142/−2）+ 新增 `TaskFileBatchBar.vue`（2 文件，+219/−2） |
| docs | 本批 | spec.md / tasks.md / TASK-BOARD.md |

### 过程记录：一处事实出入（已澄清）

用户口述「代码我自己已经提交了」，但核查发现前端仓库 `HEAD` 仍是 `a07c91b`（`Merge remote-tracking branch 'origin/main'`，拉取合并，非提交），fix-31 的两处改动**仍留在工作区**（`M TaskFileManagementPage.vue` / `?? TaskFileBatchBar.vue`），stash 与其他分支均无藏匿提交。推测是 IDE 里执行了「更新/拉取」而非「提交」。

经用户确认由助手代提前端代码，提交 `09469e9` 落地。**改动内容本身未丢失，全程无需返工。**

> 教训：用户口述「已提交」不可直接采信 —— 提交是易被「拉取/合并」误认的动作。闭环前必须核 `git log -1` + `git show --stat HEAD` + `git status` 三项。

### 关键实现要点（供后续维护参考）

1. **勾选框不是 el-table 内置 selection 列**：用户要求放在机型列开头，故用 `#default` 插槽自渲染 `el-checkbox`，选中集合按 `dataId` 自管（`selectedIds` Set + `selectedFiles` Map 存行摘要）。
2. **双集合的必要性**：`selectedIds` 存勾选状态（计数用），`selectedFiles` 存 `{ dataName, ruleProjectName }` 快照 —— 10 秒轮询会替换 `items`，弹窗可能在别的页打开，只存 id 取不到规则工程名。
3. **disabled 按钮的 tooltip**：Element Plus 的 disabled 按钮不派发鼠标事件，tooltip 必须包在 `<span class="batch-execute-wrap">` 外壳上，否则置灰提示不显示。
4. **`@click.stop`**：勾选框阻止冒泡，避免触发表格 `@row-click`（`selectRow` 会写 `ctxMenu.file`）。
5. **树形 vs 列表布局**：树形模式并入 `.list-head` 面包屑行右侧（`.batch-divider` 竖线分隔），列表模式无面包屑行，故用 `v-else` 独立新增 `.batch-bar-row`。

### 遗留

- **BAU / ISR / Maint**：纯本地 UI 状态，不联动表格、不参与执行判定（用户口径「功能暂时不做」）。
- **「执行」真实业务**：确认后仅 `ElMessage.info('执行功能暂未开放')`，不发起任何请求。
- 行内「执行」图标按钮（fix-27）保留不动。
- 后端零改动：行数据已有 `dataName` / `ruleProjectName`（fix-27 下发）。
- 提交范围：前端仓（`TaskFileManagementPage.vue` + 新增组件）单独一次提交；`DrawingToolbar.vue` 与 `assets/common/校验.gif` 为存量改动，不纳入。
