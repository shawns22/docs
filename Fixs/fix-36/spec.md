# fix-36 任务规格：规则详情弹窗左栏改「机型 → 工程」两层树 + 右栏补图标 + 机型过滤

状态：🔨 立项（D1~D6 已拍板；**代码零改动**，待用户发话实施）
关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | [tasks.md](./tasks.md)
代码基线：前端 `cd1e277` + 后端 `64599079`

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.2 fix-36 行（本次立项）
- 用户 2026-12-04 会话需求（原文见 issue.md §1，含「一个数据只能对应一个机型」的追加约束）
- 前序：fix-34（本弹窗的左右两栏改造，已闭环 `0d143a7`）；fix-35（判读中阶段名可点，`cd1e277`）
- 相关代码：
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（**唯一改动文件**）
  - 前端 `src/renderer/src/pages/template/rule-project/ruleProjectNodes.js`（图标来源，**只读引用**）
  - 前端 `src/renderer/src/components/DpiIcon.vue`（图标渲染，**只读引用**）
  - 前端 `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（机型→工程树参考实现，**只读参考**）
  - 后端 `GET /rule-projects` / `GET /rule-projects/{id}/tree` / `GET /icd/airplane/list`（**零改动**）
- 禁区核对（Z1~Z7）：**均不涉及**

## §0b 接手的前置问题

- 看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 / fix-35 与本任务**无文件重叠**
- ⚠ **并发核对通过**：`TaskFileManagementPage.vue` 当前**无在途写入者** —— fix-35 的代码已在 `cd1e277`
  提交、工作区干净（仅剩用户眼验）；task-02.3 已于 2026-12-04 闭环 ⇒ **不阻塞**
- ⚠ **本任务引入一个新的开放问题（B2）**：`icd:view` 与 `task:view` 的权限落差
  （见 §8 与看板 §4.3）—— 已按用户拍板 D3「空态不给选」实施，但落差需用户另行决策

---

## §1 任务目标

### 1.1 做什么

**R1 左栏树化**：把左栏「规则工程」从**扁平列表**改成**两层树** —— 顶层**机型节点**、下层**工程节点**
（结构参照规则列表的树：`RuleProjectWorkspace.vue:126-142` 的 `AIRPLANE → PROJECT`）。

**R2 左栏图标**：机型节点配**机型图标**、工程节点配**工程图标**，与规则列表树**同款**
（复用 `ruleProjectNodes.js` 的 `NODE_ICONS.AIRPLANE` / `NODE_ICONS.PROJECT`，经 `DpiIcon` 渲染）。

**R3 右栏图标**：右栏规则树补节点图标 —— 文件夹节点 `NODE_ICONS.FOLDER`、规则模板节点 `NODE_ICONS.TEMPLATE`。

**R4 机型过滤**：左栏**只显示该数据对应机型下的工程**（D1）——
按**机型编码**匹配（`airCode === file.planeType`，D2）；匹配不到则**空态不给选**（D3）。

**还原度**：按 D4 **只补节点图标** —— 不搬规则列表树的自定义展开三角（`折叠.svg`/`展开.svg`），
也不搬 `.tree-node`（26px 行高 + 左侧 3px 选中条）那套行样式；右栏树继续用 Element Plus 默认 caret。

### 1.2 什么算成

- 打开「规则详情」弹窗，左栏是一棵**两层树**：顶层一个**机型节点**（显示该数据对应的机型），
  下层是该机型下的**工程节点**，两节点**各带一个图标**
- 左栏**只列出该数据对应机型下的工程** —— 别的机型的工程**不出现**
- 右栏规则树里，文件夹节点带**文件夹图标**、规则模板节点带**规则节点图标**
- 数据行换成**另一个机型**的数据后打开弹窗，左栏机型节点随之变化，仍只列该机型的工程
- 该机型**匹配不到**时：左栏显示明确空态（区分「没匹配到机型」与「读不到机型信息」），**不给选**，
  右栏空态提示，**确定按钮保持禁用**
- 既有行为零变化：预选当前行关联的工程（右栏加载该工程的规则树）、勾选/全选/取消全选、
  全部展开/收起、「已选 N 条规则」计数、生成报告开关、确定回传
  `{ projectId, projectName, keys, generateReport, syncToOtherTypes }`
- 前端 `npm run lint` 0 error、`npm run build` EXIT=0；**人工眼验通过**

### 1.3 本任务不碰

- 不改后端（`GET /rule-projects`、`GET /rule-projects/{id}/tree`、`GET /icd/airplane/list` 三个只读接口已够用）
- 不改 fix-34 的回传契约（`ruleScope` 结构、只回传不提交的语义、「确定后再问是否同步其他机型」的确认框）
- 不改右栏勾选语义（父子联动、`setCheckedNodes` 必须传**节点对象数组**这一坑照旧）
- 不改「已选 N 条规则」的计数口径（只数 `TEMPLATE`，文件夹不计入）
- 不改阶段模板的过滤口径（`filterStageNodes` 按 `stageTemplateId` 剔除）
- 不改弹窗的标题/副标题文案（副标题仍显示 `file.planeType` 编码，见 §8 待澄清项）
- 不改弹窗的拖拽缩放（fix-27 三热区）与默认宽高
- 不动 `RuleProjectTree.vue` / `RuleProjectWorkspace.vue` / `ruleProjectNodes.js` / `DpiIcon.vue`（**只读引用**）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应章节 |
|---|---|---|---|---|---|
| F1 | 决策拍板 | 明确 D1~D6 口径 | spec §3 回填 | 用户确认 | §3 |
| F2 | 机型映射扩编码 | 机型表映射带上 `airCode` | `TaskFileManagementPage.vue` | 能按 `airCode` 反查 `airId` | §5.2 |
| F3 | 左栏改两层树 | 机型 → 工程 树 + 同款图标 | 同上文件 | 树结构与图标正确 | §5.3 |
| F4 | 机型过滤接入 | 只列该数据机型下的工程 | 同上文件 | 过滤生效、预选仍可用 | §5.4 |
| F5 | 右栏补图标 | 文件夹 + 模板各一图标 | 同上文件 | 图标正确、勾选不受影响 | §5.5 |
| F6 | 验证与收口 | lint/build + 眼验 + 文档 + 看板 + 单任务单提交 | commit hash + 文档回填 | 眼验通过 + hash 回填 | §6、§7 |

> **F1 已完成**；F2~F6 待用户发话开工。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 ① | 「左侧列表结构改为树结构，参考规则列表的树结构，顶层是机型节点，下边是工程节点」 | 规则列表树 = `AIRPLANE → PROJECT → FOLDER → TEMPLATE`（`RuleProjectWorkspace.vue:126-142`） | 左栏取**前两级**（机型 → 工程） |
| 用户需求 ② | 「补上同款图标」 | `ruleProjectNodes.js:15-25` 已集中定义四类图标 | **复用 `NODE_ICONS`**，不新建资源 |
| 用户需求 ③ | 「右侧的树结构也要补上图标」 | 右栏是裸 `el-tree`，无 `#default` 插槽 | 加插槽 + `DpiIcon`（D5 两类都加） |
| 用户需求 ④（追加） | 「一个数据只能对应一个机型，所以也只能显示这个数据对应机型下的工程」 | 数据行只有 `planeType`（=机型编码），工程只有 `airId` | 按 `airCode` 反查 `airId` 后过滤（D2） |
| 用户拍板 D3 | 匹配不到 ⇒ 空态不给选 | `GET /icd/airplane/list` 需 `icd:view` | 照办；权限落差登记为 B2（§8） |
| 用户拍板 D4 | 只补节点图标 | 规则列表树另有自定义展开三角与行样式 | **不搬**，保留 EP 默认 caret 与现有行样式 |
| 代码事实 | —— | `el-tree` 加 `#default` 插槽后 checkbox 仍在左侧（插槽只替换 label） | 勾选区不动，只换节点内容 |
| 代码事实 | —— | `setCheckedNodes` 内部取 `(item||{})[nodeKey]` ⇒ 必须传**节点对象数组** | `collectRuleNodes` 逻辑**原样保留** |
| 代码事实 | —— | `DATA_INFO.plane_type` 经 `ExternalFlightData.planeType` → `findVersionIdByAirCodeAndRuleName` | **`plane_type ≡ air_code`** ⇒ 匹配用 `airCode` |

**出入**：无。

---

## §3 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 左栏机型节点列哪些 | A 只列有工程的机型 / B 与规则列表一致列全部机型 | **用户拍板 A + 追加约束** —— 限定为「该数据对应的那一个机型」，下只列其下工程 |
| D2 | 数据行与机型表按哪个字段匹配 | A 按机型编码 `airCode` / B 按机型名称 `airName` / C 双兜底 | **用户拍板 A —— 按 `airCode` 匹配**（`plane_type ≡ air_code` 有后端链路证据，不受改名影响） |
| D3 | 匹配不到该机型时怎么降级 | A 回退显示全部工程 / B 空态不给选 | **用户拍板 B —— 空态不给选**（口径最干净；代价与解法见 §8 / B2） |
| D4 | 图标与展开三角还原到什么程度 | A 完全照搬规则列表树 / B 只补节点图标 | **用户拍板 B —— 只补节点图标**（不搬自定义展开三角与 `.tree-node` 行样式） |
| D5 | 右栏补哪些图标 | A 文件夹 + 规则模板都加 / B 只给规则模板加 | **用户拍板 A —— 两类都加** |
| D6 | 本次做到哪一步 | A 只立项 / B 立项后直接实施 | **用户拍板 A —— 只立项，代码零改动** |
| D7 | 机型节点名显示什么 | 实现侧判定 | 显示 `airName`；`title` 属性附 `airCode`（副标题仍是编码，见 §8） |
| D8 | 左栏宽度与机型节点字重 | 实现侧判定 | 宽度 220 → **260px**（容纳两级缩进 + 图标）；机型节点名加粗以区分层级 |
| D9 | 预选命中的工程不在过滤集内 | 实现侧判定 | **不预选** + 右栏空态「请在左侧选择规则工程」；确定按钮禁用逻辑不变 |
| D10 | 右栏树在未选工程时的空态 | 实现侧判定 | 与「该工程下暂无规则节点」区分开，前者提示去左侧选工程 |

---

## §4 实施范围

### 新建

- `docs/Fixs/fix-36/{issue,analysis,spec,tasks}.md`

### 改动

**前端** `src/renderer/src/pages/task/TaskFileManagementPage.vue`（**唯一改动文件**）

- **新增 import**
  - `import DpiIcon from '@renderer/components/DpiIcon.vue'`
  - `import { NODE_ICONS } from '@renderer/pages/template/rule-project/ruleProjectNodes'`
- **机型映射扩编码（F2）**
  - `loadAirplaneNames`（`:1199-1207`）改为同时保留 `airCode`：
    新增 `airplanesByCode`（`Map<airCode, { id, airName }>`）；`airCode` 为空的行**不入 map**
  - `airplaneNames`（`airId → airName`）保留不变（右侧/其它文案仍用）
  - ⚠ 接口失败（缺 `icd:view`）时**静默降级**的现有语义不变，但要能区分「没读到」与「没匹配到」（§5.4）
- **左栏树数据（F3/F4）**
  - 新增 computed `ruleModalProjectTree`：由 `ruleModal.file?.planeType` 在 `airplanesByCode` 里查 `airId`
    ⇒ 命中则产出一个 `AIRPLANE` 节点（`key: 'airplane-' + airId`、`name: airName`、
    `children` = 该 `airId` 下工程映射成的 `PROJECT` 节点（`key: 'project-' + id`、`name: project.name`））
    ⇒ 未命中则返回**空数组**
  - 工程节点的 `raw` 里保留**原始 project 对象**（点击后要拿 `id` / `stageTemplateId` / `name`）
- **左栏模板（F3）**
  - `v-for` 扁平列表 → `el-tree`（`node-key="key"`、`:props="{ label:'name', children:'children' }"`、
    `highlight-current`、`:default-expanded-keys` 指向该机型节点 ⇒ 默认展开）
  - `#default` 插槽：`DpiIcon :src="NODE_ICONS[data.type]"` + 节点名（`title` 带全名）
  - `#empty` 插槽：三种空态文案（§5.4）
  - `@node-click`：仅 `type === 'PROJECT'` 时调用 `selectRuleProject(raw)`；`AIRPLANE` 只做展开/收起
- **机型过滤接入（F4）**
  - `loadRuleProjects`（`:1226-1239`）的预选逻辑：改为在**过滤后的工程集合**内按 `file.ruleProjectName` 匹配；
    命中 ⇒ 选中并展开其机型父节点 + 加载右栏；未命中 ⇒ 不预选
  - 打开弹窗时 `openRuleModal`（`:1311-1326`）已 `await loadRuleProjects(file)` ⇒ 机型过滤在同一条链路上生效
- **右栏补图标（F5）**
  - 右栏 `el-tree`（`:468-477`）加 `#default` 插槽：`DpiIcon :src="NODE_ICONS[data.type]"` + 节点名
  - ⚠ `show-checkbox` 不变；`node-key`、`:props`、`@check` **一律不动**
- **样式**
  - `.rule-modal-projects` 宽度 220 → 260px（`:1984-1993`）
  - 新增 `.rule-modal-project-tree` 作用域样式：节点行高与现有 `.rule-modal-project` 对齐；
    `:deep(.el-tree-node.is-current > .el-tree-node__content)` 复刻 `.rule-modal-project.active` 的蓝底（`#e8f2ff`）
  - 机型节点名字重加粗（对照规则列表 `.tree-node--airplane > .node-label { font-weight: 600 }`）
  - 图标尺寸沿用 `--tree-node-icon-size`（`DpiIcon` 自带，14px）

### 测试改动

- **无新增自动化测试**（前端无测试框架；本任务**零后端改动** ⇒ 无需编译/权限复测）
- ⇒ 验证以「`npm run lint` + `npm run build` + **人工眼验**」为准（§6）

---

## §5 关键行为契约

### 5.1 机型过滤（F4）

1. 左栏**只显示** `file.planeType` 对应机型下的工程；其它机型的工程**一律不出现**
2. 匹配口径：**`air_plane.air_code === file.planeType`**（编码匹配，不按名称）
3. `file.planeType` 为空 ⇒ 视为「匹配不到」⇒ 空态不给选
4. 一个数据只对应一个机型 ⇒ 左栏**只有一个机型根节点**（不会出现多机型并列）
5. 该机型下**没有任何工程** ⇒ 机型节点不出现（只列有工程的机型，D1）⇒ 左栏空态
6. **不因机型过滤而改变** `ruleModal.projects` 的原始内容（过滤只在树数据组装时做）

### 5.2 机型映射（F2）

1. `loadAirplaneNames` 拉取 `GET /icd/airplane/list?pageNum=1&pageSize=200`（**参数不变**）
2. 新增 `airplanesByCode`：`Map<airCode, { id, airName }>`；`airCode` 为空/null 的行**不入 map**
   （避免空编码把所有数据行匹配到同一机型）
3. `airplaneNames`（`airId → airName`）**保留**，其它文案口径不变
4. 接口失败（`icd:view` 缺失等）⇒ 现有「静默降级」语义不变，但必须能**区分**失败与匹配不到（§5.4）

### 5.3 左栏树（F3）

1. 树为两层：**机型节点**（AIRPLANE）→ **工程节点**（PROJECT）
2. 机型节点图标 = `NODE_ICONS.AIRPLANE`（机型.gif）；工程节点图标 = `NODE_ICONS.PROJECT`（业务模板.svg）
3. 图标渲染走 `DpiIcon`（自带 DPI 适配与 compact 降采样）
4. 点击**工程节点** ⇒ 切换当前工程 ⇒ 右栏加载该工程的规则树、**清空勾选**（fix-34 既有语义不变）
5. 点击**机型节点** ⇒ 只展开/收起，**不切换工程、不清空勾选**
6. 机型节点**默认展开**（工程直接可见）
7. 当前工程高亮（`highlight-current` + 复刻的蓝底），与改版前视觉一致
8. 节点名过长省略号截断，`title` 显示全名

### 5.4 空态与降级（F4）

| 情形 | 左栏空态文案 | 右栏 | 可否选 |
|---|---|---|---|
| 机型表**读取失败**（缺 `icd:view` 等） | 「无法读取机型信息（需 icd:view 权限），不能按机型过滤规则工程」 | 空态 | **否**（D3） |
| 机型表读到但**未匹配到**该 `planeType` | 「未找到该数据对应的机型（{planeType}），暂无可选规则工程」 | 空态 | **否**（D3） |
| 匹配到机型但**该机型下无工程** | 「该数据对应机型下暂无规则工程」 | 空态 | **否** |
| 已选工程但**工程下无规则节点** | —— | 「该工程下暂无规则节点」（**沿用现有文案**） | 否 |
| **未选工程** | —— | 「请在左侧选择规则工程」（与上一条区分，D10） | 否 |

### 5.5 右栏图标（F5）

1. 右栏节点 `type` 只有 **FOLDER / TEMPLATE** ⇒ 图标分别取 `NODE_ICONS.FOLDER` / `NODE_ICONS.TEMPLATE`
2. `show-checkbox` **保留**；`node-key="key"`、`:props`（label/children）、`@check="onRuleTreeCheck"` **一律不动**
3. `collectRuleNodes` / `countCheckedRules` / `checkAllRuleNodes` / `clearCheckedRuleNodes` /
   `setRuleNodesExpanded` **逻辑零改动**
4. ⚠ `setCheckedNodes` **必须传节点对象数组**（EP 内部取 `(item||{})[nodeKey]`）—— 既有注释与实现保留
5. 「已选 N 条规则」计数口径不变（只数 TEMPLATE）

### 5.6 预选（F4 + D9）

1. 预选仍按 `file.ruleProjectName` 匹配工程名（fix-34 D5 口径不变）
2. 匹配范围 = **过滤后**的该机型工程集合
3. 命中 ⇒ 选中该工程 + 展开机型父节点 + 右栏加载其规则树
4. 未命中 ⇒ **不预选**，右栏空态「请在左侧选择规则工程」；确定按钮因无勾选而**保持禁用**

### 5.7 回归约束（零变化）

- 「确定」的回传结构 `{ projectId, projectName, keys, generateReport, syncToOtherTypes }` 不变
- 「确定」后仍弹「是否将此次规则配置同步到其他机型的数据」确认框；取消 = 不同步但选择照旧回传
- 「生成报告」开关状态与语义不变；左侧切工程时**保持**该开关状态（fix-34 既有语义）
- 弹窗拖拽缩放、默认宽高、标题/副标题文案不变
- 数据列表其余列、筛选、分页、批量执行、右键菜单全部不受影响

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 静态 | `npx eslint src/renderer/src/pages/task/TaskFileManagementPage.vue` | 0 problems |
| 构建 | `npm run build` | EXIT=0 |
| 眼验 1 | 打开「规则详情」弹窗 | 左栏是**两层树**：顶层机型节点（带机型图标），下层工程节点（带工程图标）；**机型节点默认展开** |
| 眼验 2 | 左栏内容 | 只有该数据对应机型下的工程；**别的机型工程不出现** |
| 眼验 3 | 点**机型节点** | 只展开/收起；右栏内容与勾选**不变** |
| 眼验 4 | 点**工程节点** | 右栏换成该工程的规则树；勾选被清空；工程节点高亮 |
| 眼验 5 | 右栏节点 | 文件夹节点带文件夹图标、模板节点带规则节点图标；**checkbox 位置与勾选行为不变** |
| 眼验 6 | 全选 / 取消全选 / 全部展开 / 全部收起 | 与改版前一致；「已选 N 条规则」数字正确（只数模板） |
| 眼验 7 | 换一个**不同机型**的数据行打开弹窗 | 左栏机型节点变为该数据机型，只列其下工程 |
| 眼验 8 | 预选 | 当前行关联的工程若在该机型下 ⇒ 自动选中并加载右栏；否则不预选且右栏空态提示 |
| 眼验 9 | 降级 | 构造 `planeType` 与机型编码不一致的数据 ⇒ 左栏空态提示、**不给选**、确定按钮禁用 |
| 眼验 10 | 确定 | 回传结构不变；仍弹「是否同步到其他机型」确认框 |
| 回归 | 数据列表其它列 / 筛选 / 分页 / 批量执行 / 弹窗缩放 / 生成报告开关 | 全部照旧 |

⚠ **必须人工眼验**：树结构、图标、选中态、空态静态检查看不出来。
⚠ 眼验 7 需要一个**不同机型**的数据行；眼验 9 需要构造/等待一条 `plane_type` 与机型编码不一致的数据。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| **`icd:view` 权限落差**（严格模式下弹窗失去选规则能力） | 用户已拍板 D3「空态不给选」⇒ 照办；空态文案必须写明原因；该落差**登记为看板 §4.3 开放问题 B2**（三条候选解法：后端放开 `task:view` / 数据行带 `airId` / 改回降级），**不在本任务内实施** |
| 加插槽后 checkbox DOM 变化 | 只在 label 位置加图标；眼验 5/6 覆盖勾选与半选 |
| `el-tree` 替换 `v-for` 后滚动与高亮行为变化 | 宽度 260px + `highlight-current` 复刻蓝底；眼验 4 |
| 预选集合变小导致右栏无内容 | 不预选 + 明确空态（D9/D10）；确定按钮禁用逻辑不变 |
| 机型节点名（`airName`）与副标题机型（`planeType` 编码）口径不同 | 节点 `title` 附编码；是否统一口径登记 §8 待澄清项 |
| 「只补节点图标」被误做成「完全照搬」 | spec §1.1 与 §4 明确**不搬**展开三角与 `.tree-node` 行样式；实施时对照 D4 |
| 与在途任务撞文件 | 当前无在途写入者；实施前再 `git status` 复核一次 |

---

## §8 待澄清项

- **B2（已登记到看板 §4.3）**：`GET /icd/airplane/list` 需 `icd:view`，而 fix-34 只给 `GET /rule-projects`
  放开了 `task:view` ⇒ 仅有 `task:view` 的账号读不到机型编码 ⇒ D3 严格模式下**整个弹窗失去选规则能力**。
  候选解法（**本任务不实施**）：① 后端给 `task:view` 也放开机型只读列表（与 fix-34 同款放宽）；
  ② 数据行直接带 `airId`（零新增接口，需后端加字段 + 达梦/ClickHouse 关联）；③ 改回「匹配不到就回退全部工程」。
- **机型名与编码的口径差**：左栏机型节点显示 `airName`（如「机型1」），弹窗副标题显示 `planeType` 编码（如「B737」）。
  是否把副标题也换成名称、或把节点名换成编码，**留待用户拍板**（本任务保持现状）。
- **`airCode` 为空的机型行**：不入 `airplanesByCode`（避免空编码误匹配）⇒ 这种机型下的数据一律走「未匹配到」空态。

---

## §9 实施后差异

> 2026-12-04 实施完成（D1~D6 已拍板，用户要求先验证再提交）——
> 改动**仅前端 1 个文件**：`src/renderer/src/pages/task/TaskFileManagementPage.vue`（+192 / −45 行），**后端零改动**。

### 9.1 F2 机型映射扩编码

| 改动 | 对应 |
|---|---|
| 删掉 `airplaneNames`（airId→airName）与 `airplaneName()` 助手 —— 唯一消费点是旧的左栏扁平列表，已随 F3 移除 | F2.3 |
| 新增 `airplanesByCode`（**airCode → { id, airName }**）：`getAirplaneList` 的响应整条实体取用（`AirPlane` 实体本来就同时带 `airCode`/`airName`），**`airCode` 为空的行不入表**（空编码会把所有无机型编码的数据行误匹配到同一机型） | F2.1 / F2.2 |
| 新增 `airplanesLoaded`（成功取过就不再请求；失败保留重试机会）取代旧的「`airplaneNames.size` 非空即跳过」判断 | F2.4 |
| 新增 `airplaneLoadFailed`：接口失败时置位，供空态区分「读不到机型信息」与「没匹配到机型」 | F2.4 |

### 9.2 F3 左栏改两层树

| 改动 | 对应 |
|---|---|
| 左栏 `v-for` 扁平列表 → `el-tree`（`node-key="key"`、`:props="{label:'name',children:'children'}"`、`:default-expanded-keys`、**不带 `show-checkbox`**、**不用 `highlight-current`**） | F3.1 / F3.3 |
| `#default` 插槽：`DpiIcon :src="NODE_ICONS[data.type]"` + 节点名（`title` 带全名；机型节点附 `（机型编码）`） | F3.4 |
| 节点选中态**自管**：`.is-selected` 类比对 `data.project?.id === ruleModal.projectId`（不用 EP 的 current 高亮 —— 否则点机型节点会把工程节点的高亮顶掉） | F3.7 |
| `@node-click="onRuleProjectTreeClick"`：**只有 PROJECT 节点切工程**；AIRPLANE 节点交给 EP 默认的「点击即展开/收起」，不切工程、不清勾选 | F3.5 |
| 机型根节点默认展开：`default-expanded-keys` + 一条 `watch(ruleModalProjectTree)` 兜底（异步到达时节点可能是后创建的，`default-expanded-keys` 不一定命中；只在树数据变化时展开，用户手动收起不会被顶开） | F3.6 |
| 旧样式 `.rule-modal-project` / `-name` / `-meta` / `.active` 删除，改为 `.rule-modal-project-tree` + `.rule-modal-tree-node` + `.rule-modal-node-icon` + `.rule-modal-node-label`；左栏宽度 220 → **260px** | F3.6 |

### 9.3 F4 机型过滤接入

| 改动 | 对应 |
|---|---|
| 新增 computed `ruleModalProjectTree`：`file.planeType` → `airplanesByCode` 反查 `airId` → 只保留 `project.airId` 命中的工程 → 产出 `AIRPLANE → PROJECT` 两层（`key` 沿用规则列表的 `airplane-<airId>` / `project-<id>` 约定，工程节点携带原始 project 对象） | F4.1 |
| 预选（fix-34 D5）改为在**过滤后**的工程集合内按 `ruleProjectName` 匹配；命中不到 ⇒ 不预选 | F4.2 / F4.3 |
| `openRuleModal`：`void loadAirplaneNames()` → **`await`**（机型表必须先到位，否则过滤与预选都无从谈起），并在 await 前先置 `projectsLoading = true`（避免新数据到位前闪一下上一条数据的机型 + 旧工程列表） | F4.1 / F4.2 |
| 左栏空态按 `ruleModalProjectEmptyText` 分四种：读不到机型信息 / 未标注机型 / 未找到该机型（带编码）/ 该机型下无工程 | F4.4 |

### 9.4 F5 右栏补图标

| 改动 | 对应 |
|---|---|
| 右栏 `el-tree` 加 `#default` 插槽：`DpiIcon :src="NODE_ICONS[data.type] \|\| NODE_ICONS.TEMPLATE"` + 节点名（`title` 全名） | F5.1 |
| `show-checkbox` / `node-key` / `:props` / `:expand-on-click-node` / `@check` **一律不动**；`collectRuleNodes` / `countCheckedRules` / 全选 / 取消全选 / 展开收起 **逻辑零改动**（含「`setCheckedNodes` 必须传节点对象数组」的既有坑注释） | F5.2 / F5.3 / F5.4 |
| 右栏空态区分「未选工程」（**请在左侧选择规则工程**）与「已选工程但无节点」（**该工程下暂无规则节点**） | F5.5 / D10 |

### 9.5 验证结果（2026-12-04）

| 项 | 命令 / 做法 | 结果 |
|---|---|---|
| 前端静态检查 | `npx eslint src/renderer/src/pages/task/TaskFileManagementPage.vue` | **0 problems**（EXIT=0） |
| 前端构建 | `npm run build` | **EXIT=0**（16.14s） |
| **实库口径核对**（只读） | DM8 JDBC 探针 + ClickHouse HTTP | `air_plane`：`id=1001, air_code='机型1', air_name='机型1'`；ClickHouse `DATA_INFO.plane_type` distinct = **`机型1`** ⇒ **编码匹配成立**；`fp_rule_project` 在用行 **6 条**且 `air_id` 全为 `1001`（另有 1 条 `is_deleted=1` 被后端过滤）⇒ 左栏机型节点下的工程 = 截图里的那 6 条 |
| EP 行为核对（读 element-plus 2.14.7 源码） | `tree-node-content` / `tree-node` / `model/node` | 插槽只替换 label、checkbox 仍在左；`expand-on-click-node` 点击即切换展开；`node-click` 首参是 **nodeData**（据此改正了首版取 `node.data` 的写法）；`default-expanded-keys` 在**节点创建时**生效 |
| **眼验（spec §6 的 10 项）** | — | ⬜ **待用户**（需起前端看实际效果） |

### 9.6 未做 / 移交

| 项 | 原因 | 移交给 |
|---|---|---|
| 眼验 10 项 | 需实际运行界面 | 用户 |
| **B2 权限落差**（只有 `task:view` 的账号读不到机型表 ⇒ 严格模式下无法选规则） | 用户拍板 D3「空态不给选」；本任务不改后端权限 | 看板 §4.3 B2 |
| 机型名（`airName`）与副标题机型（`planeType` 编码）口径不同 | 需用户拍板是否统一 | 用户（spec §8） |
